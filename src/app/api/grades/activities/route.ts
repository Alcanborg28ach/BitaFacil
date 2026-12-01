import { NextResponse } from "next/server";
import { getPool, query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

async function rebalancePercentages(
  client: import("pg").PoolClient,
  idAsignacion: number,
  idPeriodo: number
) {
  await client.query(
    `WITH counts AS (
       SELECT COUNT(*)::numeric AS total
       FROM actividades
       WHERE id_asignacion = $1 AND id_periodo = $2
     )
     UPDATE actividades a
     SET porcentaje = GREATEST(0.01, ROUND(100.0 / NULLIF(c.total, 0), 2))
     FROM counts c
     WHERE a.id_asignacion = $1
       AND a.id_periodo = $2
       AND c.total > 0`,
    [idAsignacion, idPeriodo]
  );
}

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_asignacion?: number;
      id_periodo?: number;
      nombre?: string;
      descripcion?: string | null;
      fecha_programada?: string | null;
      fecha_entrega?: string | null;
      calificacion_maxima?: number;
    };

    const idAsignacion = Number(body.id_asignacion);
    const idPeriodo = Number(body.id_periodo);
    const nombre = body.nombre?.trim() ?? "";
    const descripcion = body.descripcion?.trim() || null;
    const fechaProgramada = body.fecha_programada?.trim() || null;
    const fechaEntrega = body.fecha_entrega?.trim() || null;
    const calificacionMaxima = Number(body.calificacion_maxima ?? 10);

    if (!idAsignacion || !idPeriodo || nombre.length < 2) {
      return NextResponse.json(
        { error: "Ingresa el nombre de la actividad, materia y trimestre." },
        { status: 400 }
      );
    }

    if (calificacionMaxima <= 0 || calificacionMaxima > 100) {
      return NextResponse.json(
        { error: "La calificación máxima debe estar entre 1 y 100." },
        { status: 400 }
      );
    }

    const owns = await query(
      `SELECT 1
       FROM grupo_materias gm
       JOIN grupos g ON g.id_grupo = gm.id_grupo
       JOIN periodos p ON p.id_periodo = $2
       JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
       WHERE gm.id_asignacion = $1
         AND (gm.id_profe = $3 OR g.id_profe_titular = $3)
         AND c.id_profe = $3`,
      [idAsignacion, idPeriodo, auth.profeId]
    );
    if (owns.rowCount === 0) {
      return NextResponse.json(
        { error: "Asignación o trimestre no válidos." },
        { status: 404 }
      );
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const inserted = await client.query<{ id_actividad: number }>(
        `INSERT INTO actividades (
           id_asignacion, id_periodo, nombre, descripcion,
           porcentaje, fecha_programada, fecha_entrega, calificacion_maxima
         )
         VALUES ($1, $2, $3, $4, 100.00, $5::date, $6::date, $7)
         RETURNING id_actividad`,
        [
          idAsignacion,
          idPeriodo,
          nombre,
          descripcion,
          fechaProgramada,
          fechaEntrega,
          calificacionMaxima,
        ]
      );

      // Distribuye automáticamente el 100% entre el total de actividades
      await rebalancePercentages(client, idAsignacion, idPeriodo);

      const finalRes = await client.query(
        `SELECT id_actividad, id_asignacion, id_periodo, nombre, descripcion,
                porcentaje::float8 AS porcentaje,
                TO_CHAR(fecha_programada, 'YYYY-MM-DD') AS fecha_programada,
                TO_CHAR(fecha_entrega, 'YYYY-MM-DD') AS fecha_entrega,
                calificacion_maxima::float8 AS calificacion_maxima
         FROM actividades
         WHERE id_actividad = $1`,
        [inserted.rows[0].id_actividad]
      );

      await client.query("COMMIT");
      return NextResponse.json({ actividad: finalRes.rows[0] }, { status: 201 });
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[POST /api/grades/activities]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo crear la actividad."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_actividad?: number;
      nombre?: string;
      descripcion?: string | null;
      fecha_programada?: string | null;
      fecha_entrega?: string | null;
      calificacion_maxima?: number;
    };

    const idActividad = Number(body.id_actividad);
    const nombre = body.nombre?.trim() ?? "";
    const calificacionMaxima = Number(body.calificacion_maxima ?? 10);

    if (!idActividad || nombre.length < 2) {
      return NextResponse.json(
        { error: "Datos incompletos para actualizar la actividad." },
        { status: 400 }
      );
    }

    const res = await query(
      `UPDATE actividades a
       SET nombre = $1,
           descripcion = $2,
           fecha_programada = $3::date,
           fecha_entrega = $4::date,
           calificacion_maxima = $5
       FROM grupo_materias gm
       JOIN grupos g ON g.id_grupo = gm.id_grupo
       WHERE a.id_asignacion = gm.id_asignacion
         AND a.id_actividad = $6
         AND (gm.id_profe = $7 OR g.id_profe_titular = $7)
       RETURNING a.id_actividad`,
      [
        nombre,
        body.descripcion?.trim() || null,
        body.fecha_programada?.trim() || null,
        body.fecha_entrega?.trim() || null,
        calificacionMaxima,
        idActividad,
        auth.profeId,
      ]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Actividad no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PUT /api/grades/activities]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo actualizar la actividad."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idActividad = Number(searchParams.get("id"));
  if (!idActividad) {
    return NextResponse.json(
      { error: "ID de actividad inválido." },
      { status: 400 }
    );
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const deleted = await client.query<{
      id_asignacion: number;
      id_periodo: number;
    }>(
      `DELETE FROM actividades a
       USING grupo_materias gm, grupos g
       WHERE a.id_asignacion = gm.id_asignacion
         AND gm.id_grupo = g.id_grupo
         AND a.id_actividad = $1
         AND (gm.id_profe = $2 OR g.id_profe_titular = $2)
       RETURNING a.id_asignacion, a.id_periodo`,
      [idActividad, auth.profeId]
    );

    if (deleted.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Actividad no encontrada." },
        { status: 404 }
      );
    }

    const { id_asignacion, id_periodo } = deleted.rows[0];
    await rebalancePercentages(client, id_asignacion, id_periodo);

    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[DELETE /api/grades/activities]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar la actividad."
    );
    return NextResponse.json({ error: message }, { status });
  } finally {
    client.release();
  }
}
