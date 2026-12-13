import { NextResponse } from "next/server";
import { getPool, query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

function computeCaptureWindow(fechaFin: string | null) {
  if (!fechaFin) {
    return {
      hasEndDate: false,
      openDate: null as string | null,
      closeDate: null as string | null,
      isWithinWindow: true,
    };
  }

  const endMs = new Date(`${fechaFin}T00:00:00Z`).getTime();
  const openMs = endMs - 14 * 86_400_000; // 2 semanas antes
  const closeMs = endMs + 14 * 86_400_000; // 2 semana después

  const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const openDate = fmt(openMs);
  const closeDate = fmt(closeMs);
  const today = new Date().toISOString().slice(0, 10);

  return {
    hasEndDate: true,
    openDate,
    closeDate,
    isWithinWindow: today >= openDate && today <= closeDate,
  };
}

export async function GET(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const groupId = Number(searchParams.get("groupId"));
  const periodoId = Number(searchParams.get("periodoId"));

  if (!groupId || !periodoId) {
    return NextResponse.json(
      { error: "Se requieren groupId y periodoId." },
      { status: 400 }
    );
  }

  try {
    const [periodoRes, ownsGroupRes] = await Promise.all([
      query<{
        id_periodo: number;
        nombre: string;
        fecha_inicio: string | null;
        fecha_fin: string | null;
        activo: boolean;
      }>(
        `SELECT p.id_periodo, p.nombre,
                TO_CHAR(p.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                TO_CHAR(p.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                p.activo
         FROM periodos p
         JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
         WHERE p.id_periodo = $1 AND c.id_profe = $2
         LIMIT 1`,
        [periodoId, auth.profeId]
      ),
      query(
        `SELECT id_grupo FROM grupos WHERE id_grupo = $1 AND id_profe_titular = $2`,
        [groupId, auth.profeId]
      ),
    ]);

    if (periodoRes.rowCount === 0 || ownsGroupRes.rowCount === 0) {
      return NextResponse.json(
        { error: "Grupo o trimestre no encontrado." },
        { status: 404 }
      );
    }

    const periodo = periodoRes.rows[0];
    const windowInfo = computeCaptureWindow(periodo.fecha_fin);

    const [alumnosRes, evalRes, trabajosRes] = await Promise.all([
      query(
        `SELECT i.id_inscripcion, i.id_alumno, i.id_grupo, i.estatus,
                a.nombre, a.apellido_paterno, a.apellido_materno
         FROM inscripciones i
         JOIN alumnos a ON a.id_alumno = i.id_alumno
         WHERE i.id_grupo = $1 AND i.estatus = 'Activo'
         ORDER BY LOWER(a.apellido_paterno) ASC, LOWER(COALESCE(a.apellido_materno, '')) ASC, LOWER(a.nombre) ASC`,
        [groupId]
      ),
      query(
        `SELECT id_evaluacion, id_alumno,
                conducta::float8 AS conducta,
                participacion::float8 AS participacion,
                asistencia::float8 AS asistencia,
                examen::float8 AS examen,
                trabajos::float8 AS trabajos,
                promedio_general::float8 AS promedio_general,
                observaciones
         FROM evaluaciones_trimestre
         WHERE id_profe = $1 AND id_grupo = $2 AND id_periodo = $3`,
        [auth.profeId, groupId, periodoId]
      ),
      // Promedio sugerido de Trabajos a partir de la sábana de actividades del trimestre
      query<{ id_alumno: number; promedio_trabajos: number | null }>(
        `SELECT ca.id_alumno,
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
                )::float8 AS promedio_trabajos
         FROM calificaciones_actividades ca
         JOIN actividades act ON act.id_actividad = ca.id_actividad
         JOIN grupo_materias gm ON gm.id_asignacion = act.id_asignacion
         WHERE gm.id_grupo = $1
           AND act.id_periodo = $2
           AND ca.estatus IN ('Calificada', 'NoEntrego')
         GROUP BY ca.id_alumno`,
        [groupId, periodoId]
      ),
    ]);

    const trabajosSugeridos: Record<number, number> = {};
    for (const row of trabajosRes.rows) {
      if (row.promedio_trabajos !== null) {
        trabajosSugeridos[row.id_alumno] = row.promedio_trabajos;
      }
    }

    return NextResponse.json({
      periodo,
      window: windowInfo,
      alumnos: alumnosRes.rows,
      evaluaciones: evalRes.rows,
      trabajosSugeridos,
    });
  } catch (error) {
    console.error("[GET /api/grades/trimester-eval]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "Error al cargar el cierre de trimestre. Verifica que ejecutaste el Bloque 2 de database/01_schema.sql en DBeaver."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

interface TrimesterEntryInput {
  id_alumno: number;
  conducta: number | null;
  participacion: number | null;
  asistencia: number | null;
  examen: number | null;
  trabajos: number | null;
  observaciones?: string | null;
}

function sanitizeScore(val: number | null | undefined): number | null {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
  const n = Number(val);
  if (n < 0 || n > 10) return null;
  return Math.round(n * 10) / 10;
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_grupo?: number;
      id_periodo?: number;
      allowOverride?: boolean;
      entries?: TrimesterEntryInput[];
    };

    const idGrupo = Number(body.id_grupo);
    const idPeriodo = Number(body.id_periodo);
    const entries = body.entries ?? [];

    if (!idGrupo || !idPeriodo || !Array.isArray(entries)) {
      return NextResponse.json(
        { error: "Datos incompletos para guardar el cierre de trimestre." },
        { status: 400 }
      );
    }

    const periodCheck = await query<{ fecha_fin: string | null }>(
      `SELECT TO_CHAR(p.fecha_fin, 'YYYY-MM-DD') AS fecha_fin
       FROM periodos p
       JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
       JOIN grupos g ON g.id_grupo = $1
       WHERE p.id_periodo = $2
         AND c.id_profe = $3
         AND g.id_profe_titular = $3`,
      [idGrupo, idPeriodo, auth.profeId]
    );

    if (periodCheck.rowCount === 0) {
      return NextResponse.json(
        { error: "Grupo o trimestre no válido." },
        { status: 404 }
      );
    }

    const win = computeCaptureWindow(periodCheck.rows[0].fecha_fin);
    if (!win.isWithinWindow && !body.allowOverride) {
      return NextResponse.json(
        {
          error: `La ventana oficial de captura es del ${win.openDate} al ${win.closeDate}. Activa el modo extemporáneo si necesitas guardar fuera de fecha.`,
        },
        { status: 403 }
      );
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Calcula Trabajos automáticamente desde la Sábana de Calificaciones del trimestre
      const trabajosRes = await client.query<{
        id_alumno: number;
        promedio_trabajos: number | null;
      }>(
        `SELECT ca.id_alumno,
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
                )::float8 AS promedio_trabajos
         FROM calificaciones_actividades ca
         JOIN actividades act ON act.id_actividad = ca.id_actividad
         JOIN grupo_materias gm ON gm.id_asignacion = act.id_asignacion
         WHERE gm.id_grupo = $1
           AND act.id_periodo = $2
           AND ca.estatus IN ('Calificada', 'NoEntrego')
         GROUP BY ca.id_alumno`,
        [idGrupo, idPeriodo]
      );

      const trabajosAutoMap = new Map<number, number>();
      for (const r of trabajosRes.rows) {
        if (r.promedio_trabajos !== null) {
          trabajosAutoMap.set(r.id_alumno, r.promedio_trabajos);
        }
      }

      let saved = 0;
      for (const e of entries) {
        const idAlumno = Number(e.id_alumno);
        if (!idAlumno) continue;

        const conducta = sanitizeScore(e.conducta);
        const participacion = sanitizeScore(e.participacion);
        const asistencia = sanitizeScore(e.asistencia);
        const examen = sanitizeScore(e.examen);
        const trabajos = sanitizeScore(trabajosAutoMap.get(idAlumno) ?? null);

        const nums = [conducta, participacion, asistencia, examen, trabajos].filter(
          (v): v is number => v !== null
        );
        const promedioGeneral =
          nums.length > 0
            ? Math.round(
              (nums.reduce((acc, v) => acc + v, 0) / nums.length) * 10
            ) / 10
            : null;

        await client.query(
          `INSERT INTO evaluaciones_trimestre (
             id_profe, id_grupo, id_periodo, id_alumno,
             conducta, participacion, asistencia, examen, trabajos,
             promedio_general, observaciones, fecha_actualizacion
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
           ON CONFLICT (id_grupo, id_periodo, id_alumno) DO UPDATE SET
             conducta = EXCLUDED.conducta,
             participacion = EXCLUDED.participacion,
             asistencia = EXCLUDED.asistencia,
             examen = EXCLUDED.examen,
             trabajos = EXCLUDED.trabajos,
             promedio_general = EXCLUDED.promedio_general,
             observaciones = EXCLUDED.observaciones,
             fecha_actualizacion = NOW()`,
          [
            auth.profeId,
            idGrupo,
            idPeriodo,
            idAlumno,
            conducta,
            participacion,
            asistencia,
            examen,
            trabajos,
            promedioGeneral,
            e.observaciones?.trim() || null,
          ]
        );
        saved++;
      }

      await client.query("COMMIT");
      return NextResponse.json({ ok: true, saved });
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[PUT /api/grades/trimester-eval]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo guardar el cierre de trimestre."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
