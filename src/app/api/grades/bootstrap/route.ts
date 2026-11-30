import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import { requirePostgresTeacher } from "@/modules/grades/server-auth";

export async function GET() {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { profeId } = auth;

  try {
    const [escuelas, ciclos, periodos, grupos, materias, asignaciones] =
      await Promise.all([
        query(
          `SELECT id_escuela, nombre, clave_trabajo, direccion
           FROM escuelas
           WHERE id_profe_creador = $1
           ORDER BY nombre ASC`,
          [profeId]
        ),
        query(
          `SELECT id_ciclo, nombre,
                  TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                  TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                  activo
           FROM ciclos_escolares
           WHERE id_profe = $1
           ORDER BY activo DESC, fecha_inicio DESC`,
          [profeId]
        ),
        query(
          `SELECT p.id_periodo, p.id_ciclo, p.nombre, p.orden,
                  TO_CHAR(p.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                  TO_CHAR(p.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                  p.activo
           FROM periodos p
           JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
           WHERE c.id_profe = $1
           ORDER BY p.id_ciclo DESC, p.orden ASC, p.id_periodo ASC`,
          [profeId]
        ),
        query(
          `SELECT g.id_grupo, g.id_escuela, g.id_ciclo, g.grado, g.seccion, g.turno,
                  e.nombre AS escuela_nombre,
                  c.nombre AS ciclo_nombre,
                  COUNT(i.id_inscripcion) FILTER (WHERE i.estatus = 'Activo')::int AS total_alumnos
           FROM grupos g
           JOIN escuelas e ON e.id_escuela = g.id_escuela
           JOIN ciclos_escolares c ON c.id_ciclo = g.id_ciclo
           LEFT JOIN inscripciones i ON i.id_grupo = g.id_grupo
           WHERE g.id_profe_titular = $1
           GROUP BY g.id_grupo, e.nombre, c.nombre, c.activo
           ORDER BY c.activo DESC, e.nombre ASC, g.grado ASC, g.seccion ASC`,
          [profeId]
        ),
        query(
          `SELECT id_materia, nombre, tipo
           FROM materias
           WHERE id_profe = $1
           ORDER BY tipo ASC, nombre ASC`,
          [profeId]
        ),
        query(
          `SELECT gm.id_asignacion, gm.id_grupo, gm.id_materia,
                  m.nombre AS materia_nombre, m.tipo AS materia_tipo
           FROM grupo_materias gm
           JOIN materias m ON m.id_materia = gm.id_materia
           JOIN grupos g ON g.id_grupo = gm.id_grupo
           WHERE gm.id_profe = $1 OR g.id_profe_titular = $1
           ORDER BY m.tipo ASC, m.nombre ASC`,
          [profeId]
        ),
      ]);

    return NextResponse.json({
      escuelas: escuelas.rows,
      ciclos: ciclos.rows,
      periodos: periodos.rows,
      grupos: grupos.rows,
      materias: materias.rows,
      asignaciones: asignaciones.rows,
    });
  } catch (error) {
    console.error("[GET /api/grades/bootstrap]", error);
    return NextResponse.json(
      { error: "Error al cargar los datos del módulo de calificaciones." },
      { status: 500 }
    );
  }
}
