import { NextResponse } from "next/server";
import { getPool, query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";
import type { EstatusNota } from "@/modules/grades/types";

const VALID_ESTATUS = new Set<EstatusNota>([
  "Calificada",
  "Pendiente",
  "NoEntrego",
  "Justificada",
]);

export async function GET(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const groupId = Number(searchParams.get("groupId"));
  const asignacionId = Number(searchParams.get("asignacionId"));
  const periodoId = Number(searchParams.get("periodoId"));

  if (!groupId || !asignacionId || !periodoId) {
    return NextResponse.json(
      { error: "Se requieren groupId, asignacionId y periodoId." },
      { status: 400 }
    );
  }

  try {
    const owns = await query(
      `SELECT 1
       FROM grupo_materias gm
       JOIN grupos g ON g.id_grupo = gm.id_grupo
       WHERE gm.id_asignacion = $1
         AND g.id_grupo = $2
         AND (gm.id_profe = $3 OR g.id_profe_titular = $3)`,
      [asignacionId, groupId, auth.profeId]
    );
    if (owns.rowCount === 0) {
      return NextResponse.json(
        { error: "No tienes acceso a este grupo o materia." },
        { status: 404 }
      );
    }

    const [alumnosRes, actividadesRes, notasRes] = await Promise.all([
      query(
        `SELECT i.id_inscripcion, i.id_alumno, i.id_grupo, i.numero_lista, i.estatus,
                a.nombre, a.apellido_paterno, a.apellido_materno,
                a.contacto_uno, a.nombre_contacto_uno
         FROM inscripciones i
         JOIN alumnos a ON a.id_alumno = i.id_alumno
         WHERE i.id_grupo = $1 AND i.estatus = 'Activo'
         ORDER BY LOWER(a.apellido_paterno) ASC, LOWER(COALESCE(a.apellido_materno, '')) ASC, LOWER(a.nombre) ASC`,
        [groupId]
      ),
      query(
        `SELECT id_actividad, id_asignacion, id_periodo, nombre, descripcion,
                porcentaje::float8 AS porcentaje,
                TO_CHAR(fecha_programada, 'YYYY-MM-DD') AS fecha_programada,
                TO_CHAR(fecha_entrega, 'YYYY-MM-DD') AS fecha_entrega,
                calificacion_maxima::float8 AS calificacion_maxima
         FROM actividades
         WHERE id_asignacion = $1 AND id_periodo = $2
         ORDER BY COALESCE(fecha_programada, fecha_entrega) ASC NULLS LAST, id_actividad ASC`,
        [asignacionId, periodoId]
      ),
      query(
        `SELECT ca.id_nota, ca.id_actividad, ca.id_alumno,
                ca.calificacion::float8 AS calificacion,
                ca.estatus, ca.observaciones
         FROM calificaciones_actividades ca
         JOIN actividades a ON a.id_actividad = ca.id_actividad
         WHERE a.id_asignacion = $1 AND a.id_periodo = $2`,
        [asignacionId, periodoId]
      ),
    ]);

    return NextResponse.json({
      alumnos: alumnosRes.rows,
      actividades: actividadesRes.rows,
      notas: notasRes.rows,
    });
  } catch (error) {
    console.error("[GET /api/grades/scores]", error);
    return NextResponse.json(
      { error: "Error al cargar la sábana de calificaciones." },
      { status: 500 }
    );
  }
}

interface ScoreEntryInput {
  id_actividad: number;
  id_alumno: number;
  calificacion: number | null;
  estatus: EstatusNota;
  observaciones?: string | null;
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as { entries?: ScoreEntryInput[] };
    const entries = body.entries ?? [];

    if (!Array.isArray(entries) || entries.length === 0) {
      return NextResponse.json({ ok: true, saved: 0 });
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Verifica propiedad de todas las actividades involucradas
      const activityIds = Array.from(
        new Set(entries.map((e) => Number(e.id_actividad)).filter(Boolean))
      );

      const allowedActs = await client.query<{ id_actividad: number }>(
        `SELECT a.id_actividad
         FROM actividades a
         JOIN grupo_materias gm ON gm.id_asignacion = a.id_asignacion
         JOIN grupos g ON g.id_grupo = gm.id_grupo
         WHERE a.id_actividad = ANY($1::int[])
           AND (gm.id_profe = $2 OR g.id_profe_titular = $2)`,
        [activityIds, auth.profeId]
      );
      const allowedSet = new Set(allowedActs.rows.map((r) => r.id_actividad));

      let saved = 0;
      for (const entry of entries) {
        const idActividad = Number(entry.id_actividad);
        const idAlumno = Number(entry.id_alumno);
        if (!allowedSet.has(idActividad) || !idAlumno) continue;

        const estatus: EstatusNota = VALID_ESTATUS.has(entry.estatus)
          ? entry.estatus
          : "Calificada";

        const calificacion =
          entry.calificacion === null || entry.calificacion === undefined
            ? null
            : Number(entry.calificacion);

        if (calificacion !== null && (Number.isNaN(calificacion) || calificacion < 0 || calificacion > 100)) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            { error: "Las calificaciones deben estar entre 0 y 100." },
            { status: 400 }
          );
        }

        await client.query(
          `INSERT INTO calificaciones_actividades (
             id_actividad, id_alumno, calificacion, estatus, observaciones, fecha_registro
           )
           VALUES ($1, $2, $3, $4, $5, NOW())
           ON CONFLICT (id_actividad, id_alumno) DO UPDATE SET
             calificacion = EXCLUDED.calificacion,
             estatus = EXCLUDED.estatus,
             observaciones = EXCLUDED.observaciones,
             fecha_registro = NOW()`,
          [
            idActividad,
            idAlumno,
            calificacion,
            estatus,
            entry.observaciones?.trim() || null,
          ]
        );
        saved++;
      }

      await client.query("COMMIT");
      return NextResponse.json({ ok: true, saved });
    } catch (txError) {
      await client.query("ROLLBACK");
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[PUT /api/grades/scores]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudieron guardar las calificaciones."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
