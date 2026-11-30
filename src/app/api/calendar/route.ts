import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import { requirePostgresTeacher } from "@/modules/grades/server-auth";

function getMonthBounds(monthParam: string | null): {
  month: string;
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const fallback = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}`;
  const valid =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : fallback;
  const [yStr, mStr] = valid.split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();

  return {
    month: valid,
    startDate: `${valid}-01`,
    endDate: `${valid}-${String(lastDay).padStart(2, "0")}`,
  };
}

export async function GET(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const { month, startDate, endDate } = getMonthBounds(
    searchParams.get("month")
  );
  const schoolIdRaw = searchParams.get("schoolId");
  const schoolId = schoolIdRaw ? Number(schoolIdRaw) : null;

  const { profeId } = auth;

  try {
    const [settingsRes, escuelasRes, periodosRes, asignacionesRes, daysRes, actsRes] =
      await Promise.all([
        query<{
          actividades_por_dia_default: number;
          dias_laborables: number[];
          inicio_semana: 0 | 1;
        }>(
          `SELECT actividades_por_dia_default, dias_laborables, inicio_semana
           FROM calendario_configuracion
           WHERE id_profe = $1
           LIMIT 1`,
          [profeId]
        ),
        query(
          `SELECT id_escuela, nombre
           FROM escuelas
           WHERE id_profe_creador = $1
           ORDER BY nombre ASC`,
          [profeId]
        ),
        query(
          `SELECT p.id_periodo, p.id_ciclo, p.nombre,
                  TO_CHAR(p.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                  TO_CHAR(p.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                  p.activo
           FROM periodos p
           JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
           WHERE c.id_profe = $1
           ORDER BY c.activo DESC, p.orden ASC`,
          [profeId]
        ),
        query(
          `SELECT gm.id_asignacion, g.id_grupo, g.id_ciclo, g.id_escuela,
                  (g.grado || '° ' || g.seccion || ' (' || g.turno || ')') AS grupo_label,
                  m.nombre AS materia_nombre
           FROM grupo_materias gm
           JOIN grupos g ON g.id_grupo = gm.id_grupo
           JOIN materias m ON m.id_materia = gm.id_materia
           WHERE gm.id_profe = $1 OR g.id_profe_titular = $1
           ORDER BY g.grado ASC, g.seccion ASC, m.nombre ASC`,
          [profeId]
        ),
        query(
          `SELECT id_dia, id_ciclo, id_escuela,
                  TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha,
                  tipo_dia, titulo, notas, limite_actividades, color
           FROM calendario_dias
           WHERE id_profe = $1
             AND fecha BETWEEN $2::date AND $3::date
             AND ($4::int IS NULL OR id_escuela IS NULL OR id_escuela = $4::int)
           ORDER BY fecha ASC, id_escuela NULLS FIRST`,
          [profeId, startDate, endDate, schoolId]
        ),
        query(
          `SELECT a.id_actividad, a.id_asignacion, a.id_periodo, a.nombre, a.descripcion,
                  a.porcentaje::float8 AS porcentaje,
                  TO_CHAR(a.fecha_programada, 'YYYY-MM-DD') AS fecha_programada,
                  TO_CHAR(a.fecha_entrega, 'YYYY-MM-DD') AS fecha_entrega,
                  a.calificacion_maxima::float8 AS calificacion_maxima,
                  m.nombre AS materia_nombre,
                  (g.grado || '° ' || g.seccion) AS grupo_label,
                  g.id_grupo,
                  g.id_escuela,
                  p.nombre AS periodo_nombre
           FROM actividades a
           JOIN grupo_materias gm ON gm.id_asignacion = a.id_asignacion
           JOIN grupos g ON g.id_grupo = gm.id_grupo
           JOIN materias m ON m.id_materia = gm.id_materia
           JOIN periodos p ON p.id_periodo = a.id_periodo
           WHERE (gm.id_profe = $1 OR g.id_profe_titular = $1)
             AND COALESCE(a.fecha_programada, a.fecha_entrega) BETWEEN $2::date AND $3::date
             AND ($4::int IS NULL OR g.id_escuela = $4::int)
           ORDER BY COALESCE(a.fecha_programada, a.fecha_entrega) ASC, a.id_actividad ASC`,
          [profeId, startDate, endDate, schoolId]
        ),
      ]);

    const settings = settingsRes.rows[0] ?? {
      actividades_por_dia_default: 3,
      dias_laborables: [1, 2, 3, 4, 5],
      inicio_semana: 1 as const,
    };

    return NextResponse.json({
      month,
      settings,
      escuelas: escuelasRes.rows,
      periodos: periodosRes.rows,
      asignaciones: asignacionesRes.rows,
      days: daysRes.rows,
      activities: actsRes.rows,
    });
  } catch (error) {
    console.error("[GET /api/calendar]", error);
    return NextResponse.json(
      { error: "Error al cargar los datos del calendario." },
      { status: 500 }
    );
  }
}
