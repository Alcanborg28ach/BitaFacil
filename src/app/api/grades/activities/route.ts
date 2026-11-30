import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_asignacion?: number;
      id_periodo?: number;
      nombre?: string;
      descripcion?: string | null;
      porcentaje?: number;
      fecha_programada?: string | null;
      fecha_entrega?: string | null;
      calificacion_maxima?: number;
    };

    const idAsignacion = Number(body.id_asignacion);
    const idPeriodo = Number(body.id_periodo);
    const nombre = body.nombre?.trim() ?? "";
    const descripcion = body.descripcion?.trim() || null;
    const porcentaje = Number(body.porcentaje ?? 100);
    const fechaProgramada = body.fecha_programada?.trim() || null;
    const fechaEntrega = body.fecha_entrega?.trim() || null;
    const calificacionMaxima = Number(body.calificacion_maxima ?? 10);

    if (!idAsignacion || !idPeriodo || nombre.length < 2) {
      return NextResponse.json(
        { error: "Ingresa el nombre de la actividad, materia y trimestre." },
        { status: 400 }
      );
    }

    if (porcentaje <= 0 || porcentaje > 100) {
      return NextResponse.json(
        { error: "El peso/porcentaje debe estar entre 1 y 100." },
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

    const res = await query(
      `INSERT INTO actividades (
         id_asignacion, id_periodo, nombre, descripcion,
         porcentaje, fecha_programada, fecha_entrega, calificacion_maxima
       )
       VALUES ($1, $2, $3, $4, $5, $6::date, $7::date, $8)
       RETURNING id_actividad, id_asignacion, id_periodo, nombre, descripcion,
                 porcentaje::float8 AS porcentaje,
                 TO_CHAR(fecha_programada, 'YYYY-MM-DD') AS fecha_programada,
                 TO_CHAR(fecha_entrega, 'YYYY-MM-DD') AS fecha_entrega,
                 calificacion_maxima::float8 AS calificacion_maxima`,
      [
        idAsignacion,
        idPeriodo,
        nombre,
        descripcion,
        porcentaje,
        fechaProgramada,
        fechaEntrega,
        calificacionMaxima,
      ]
    );

    return NextResponse.json({ actividad: res.rows[0] }, { status: 201 });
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
      porcentaje?: number;
      fecha_programada?: string | null;
      fecha_entrega?: string | null;
      calificacion_maxima?: number;
    };

    const idActividad = Number(body.id_actividad);
    const nombre = body.nombre?.trim() ?? "";
    const porcentaje = Number(body.porcentaje ?? 100);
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
           porcentaje = $3,
           fecha_programada = $4::date,
           fecha_entrega = $5::date,
           calificacion_maxima = $6
       FROM grupo_materias gm
       JOIN grupos g ON g.id_grupo = gm.id_grupo
       WHERE a.id_asignacion = gm.id_asignacion
         AND a.id_actividad = $7
         AND (gm.id_profe = $8 OR g.id_profe_titular = $8)
       RETURNING a.id_actividad`,
      [
        nombre,
        body.descripcion?.trim() || null,
        porcentaje,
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

  try {
    const res = await query(
      `DELETE FROM actividades a
       USING grupo_materias gm, grupos g
       WHERE a.id_asignacion = gm.id_asignacion
         AND gm.id_grupo = g.id_grupo
         AND a.id_actividad = $1
         AND (gm.id_profe = $2 OR g.id_profe_titular = $2)`,
      [idActividad, auth.profeId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Actividad no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/activities]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar la actividad."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
