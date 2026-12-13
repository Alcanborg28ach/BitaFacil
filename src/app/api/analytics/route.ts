import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import { requirePostgresTeacher } from "@/modules/grades/server-auth";
import { getPerformanceLevel } from "@/core/grading/levels";

export async function GET(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const cicloId = searchParams.get("cicloId")
    ? Number(searchParams.get("cicloId"))
    : null;
  const periodoId = searchParams.get("periodoId")
    ? Number(searchParams.get("periodoId"))
    : null;
  const month = searchParams.get("month")
    ? Number(searchParams.get("month"))
    : null;
  const groupId = searchParams.get("groupId")
    ? Number(searchParams.get("groupId"))
    : null;

  const { profeId } = auth;

  try {
    const [ciclosRes, periodosRes, gruposRes] = await Promise.all([
      query(
        `SELECT id_ciclo, nombre, activo
         FROM ciclos_escolares
         WHERE id_profe = $1
         ORDER BY activo DESC, fecha_inicio DESC`,
        [profeId]
      ),
      query(
        `SELECT p.id_periodo, p.id_ciclo, p.nombre, p.orden, p.activo
         FROM periodos p
         JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
         WHERE c.id_profe = $1
         ORDER BY c.activo DESC, p.orden ASC`,
        [profeId]
      ),
      query(
        `SELECT g.id_grupo, g.id_ciclo,
                (g.grado || '° ' || g.seccion || ' (' || g.turno || ')') AS label,
                e.nombre AS escuela_nombre
         FROM grupos g
         JOIN escuelas e ON e.id_escuela = g.id_escuela
         WHERE g.id_profe_titular = $1
         ORDER BY g.grado ASC, g.seccion ASC`,
        [profeId]
      ),
    ]);

    // 1. Promedios por alumno y materia (campo) desde actividades
    const campoStudentScores = await query<{
      id_materia: number;
      materia_nombre: string;
      materia_tipo: string;
      id_alumno: number;
      promedio_campo: number | null;
    }>(
      `SELECT m.id_materia,
              m.nombre AS materia_nombre,
              m.tipo AS materia_tipo,
              ca.id_alumno,
              ROUND(
                AVG(
                  CASE
                    WHEN ca.estatus = 'NoEntrego' THEN 0
                    WHEN ca.estatus = 'Calificada' AND ca.calificacion IS NOT NULL
                      THEN (ca.calificacion / NULLIF(act.calificacion_maxima, 0)) * 10
                    ELSE NULL
                  END
                ),
                1
              )::float8 AS promedio_campo
       FROM calificaciones_actividades ca
       JOIN actividades act ON act.id_actividad = ca.id_actividad
       JOIN grupo_materias gm ON gm.id_asignacion = act.id_asignacion
       JOIN grupos g ON g.id_grupo = gm.id_grupo
       JOIN materias m ON m.id_materia = gm.id_materia
       JOIN periodos p ON p.id_periodo = act.id_periodo
       WHERE (gm.id_profe = $1 OR g.id_profe_titular = $1)
         AND ca.estatus IN ('Calificada', 'NoEntrego')
         AND ($2::int IS NULL OR g.id_ciclo = $2::int)
         AND ($3::int IS NULL OR act.id_periodo = $3::int)
         AND ($4::int IS NULL OR g.id_grupo = $4::int)
         AND ($5::int IS NULL OR EXTRACT(MONTH FROM COALESCE(act.fecha_programada, act.fecha_entrega)) = $5::int)
       GROUP BY m.id_materia, m.nombre, m.tipo, ca.id_alumno`,
      [profeId, cicloId, periodoId, groupId, month]
    );

    // Agrupa estadísticas por campo (materia)
    const campoMap = new Map<
      number,
      {
        id_materia: number;
        nombre: string;
        tipo: string;
        scores: number[];
        esperado: number;
        desarrollo: number;
        apoyo: number;
      }
    >();

    for (const row of campoStudentScores.rows) {
      if (row.promedio_campo === null) continue;
      let entry = campoMap.get(row.id_materia);
      if (!entry) {
        entry = {
          id_materia: row.id_materia,
          nombre: row.materia_nombre,
          tipo: row.materia_tipo,
          scores: [],
          esperado: 0,
          desarrollo: 0,
          apoyo: 0,
        };
        campoMap.set(row.id_materia, entry);
      }
      entry.scores.push(row.promedio_campo);
      const lvl = getPerformanceLevel(row.promedio_campo);
      if (lvl) entry[lvl.key]++;
    }

    const campos = Array.from(campoMap.values())
      .map((c) => ({
        id_materia: c.id_materia,
        nombre: c.nombre,
        tipo: c.tipo,
        promedio:
          c.scores.length > 0
            ? Math.round(
                (c.scores.reduce((a, b) => a + b, 0) / c.scores.length) * 10
              ) / 10
            : 0,
        total_alumnos: c.scores.length,
        esperado: c.esperado,
        desarrollo: c.desarrollo,
        apoyo: c.apoyo,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    // 2. Rubros del Cierre de Trimestre (si existe la tabla evaluaciones_trimestre)
    let rubrosSummary = {
      conducta: null as number | null,
      participacion: null as number | null,
      asistencia: null as number | null,
      examen: null as number | null,
      trabajos: null as number | null,
      promedio_general: null as number | null,
      evaluados: 0,
    };
    const cierreByAlumno = new Map<number, number>();

    try {
      const rubrosRes = await query<{
        conducta: number | null;
        participacion: number | null;
        asistencia: number | null;
        examen: number | null;
        trabajos: number | null;
        promedio_general: number | null;
        evaluados: number;
      }>(
        `SELECT ROUND(AVG(et.conducta), 1)::float8 AS conducta,
                ROUND(AVG(et.participacion), 1)::float8 AS participacion,
                ROUND(AVG(et.asistencia), 1)::float8 AS asistencia,
                ROUND(AVG(et.examen), 1)::float8 AS examen,
                ROUND(AVG(et.trabajos), 1)::float8 AS trabajos,
                ROUND(AVG(et.promedio_general), 1)::float8 AS promedio_general,
                COUNT(DISTINCT et.id_alumno)::int AS evaluados
         FROM evaluaciones_trimestre et
         JOIN grupos g ON g.id_grupo = et.id_grupo
         WHERE et.id_profe = $1
           AND ($2::int IS NULL OR g.id_ciclo = $2::int)
           AND ($3::int IS NULL OR et.id_periodo = $3::int)
           AND ($4::int IS NULL OR et.id_grupo = $4::int)`,
        [profeId, cicloId, periodoId, groupId]
      );
      if (rubrosRes.rows[0]) {
        rubrosSummary = rubrosRes.rows[0];
      }

      const cierreStudents = await query<{
        id_alumno: number;
        promedio_cierre: number | null;
      }>(
        `SELECT et.id_alumno,
                ROUND(AVG(et.promedio_general), 1)::float8 AS promedio_cierre
         FROM evaluaciones_trimestre et
         JOIN grupos g ON g.id_grupo = et.id_grupo
         WHERE et.id_profe = $1
           AND et.promedio_general IS NOT NULL
           AND ($2::int IS NULL OR g.id_ciclo = $2::int)
           AND ($3::int IS NULL OR et.id_periodo = $3::int)
           AND ($4::int IS NULL OR et.id_grupo = $4::int)
         GROUP BY et.id_alumno`,
        [profeId, cicloId, periodoId, groupId]
      );
      for (const r of cierreStudents.rows) {
        if (r.promedio_cierre !== null) {
          cierreByAlumno.set(r.id_alumno, r.promedio_cierre);
        }
      }
    } catch {
      // Si aún no ejecutan el Bloque 2 SQL, la gráfica por campos igual funciona
    }

    // 3. Desglose por alumno (ordenado alfabéticamente por apellido paterno)
    const studentsRes = await query<{
      id_alumno: number;
      nombre: string;
      apellido_paterno: string;
      apellido_materno: string | null;
      grupo_label: string;
    }>(
      `SELECT a.id_alumno, a.nombre, a.apellido_paterno, a.apellido_materno,
              (g.grado || '° ' || g.seccion) AS grupo_label
       FROM inscripciones i
       JOIN alumnos a ON a.id_alumno = i.id_alumno
       JOIN grupos g ON g.id_grupo = i.id_grupo
       WHERE g.id_profe_titular = $1
         AND i.estatus = 'Activo'
         AND ($2::int IS NULL OR g.id_ciclo = $2::int)
         AND ($3::int IS NULL OR g.id_grupo = $3::int)
       GROUP BY a.id_alumno, a.nombre, a.apellido_paterno, a.apellido_materno, g.grado, g.seccion
       ORDER BY LOWER(a.apellido_paterno) ASC, LOWER(COALESCE(a.apellido_materno, '')) ASC, LOWER(a.nombre) ASC`,
      [profeId, cicloId, groupId]
    );

    // Promedio de actividades por alumno
    const actScoresByAlumno = new Map<number, number[]>();
    for (const row of campoStudentScores.rows) {
      if (row.promedio_campo === null) continue;
      const arr = actScoresByAlumno.get(row.id_alumno) ?? [];
      arr.push(row.promedio_campo);
      actScoresByAlumno.set(row.id_alumno, arr);
    }

    const overallCounts = { esperado: 0, desarrollo: 0, apoyo: 0, sinDatos: 0 };
    const finalScores: number[] = [];

    const alumnos = studentsRes.rows.map((st) => {
      const actArr = actScoresByAlumno.get(st.id_alumno) ?? [];
      const promAct =
        actArr.length > 0
          ? Math.round(
              (actArr.reduce((a, b) => a + b, 0) / actArr.length) * 10
            ) / 10
          : null;
      const promCierre = cierreByAlumno.get(st.id_alumno) ?? null;
      const promFinal =
        month !== null
          ? promAct
          : promCierre !== null
          ? promCierre
          : promAct;

      const lvl = getPerformanceLevel(promFinal);
      if (lvl) {
        overallCounts[lvl.key]++;
        if (promFinal !== null) finalScores.push(promFinal);
      } else {
        overallCounts.sinDatos++;
      }

      return {
        id_alumno: st.id_alumno,
        nombre_completo: `${st.apellido_paterno} ${st.apellido_materno ?? ""}, ${st.nombre}`.trim(),
        grupo_label: st.grupo_label,
        promedio_actividades: promAct,
        promedio_cierre: promCierre,
        promedio_final: promFinal,
        nivel: lvl?.key ?? null,
      };
    });

    const promedioGeneral =
      finalScores.length > 0
        ? Math.round(
            (finalScores.reduce((a, b) => a + b, 0) / finalScores.length) * 10
          ) / 10
        : null;

    return NextResponse.json({
      filters: {
        ciclos: ciclosRes.rows,
        periodos: periodosRes.rows,
        grupos: gruposRes.rows,
      },
      overall: {
        ...overallCounts,
        total_evaluados: finalScores.length,
        promedio_general: promedioGeneral,
        rubros: rubrosSummary,
      },
      campos,
      alumnos,
    });
  } catch (error) {
    console.error("[GET /api/analytics]", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las gráficas." },
      { status: 500 }
    );
  }
}
