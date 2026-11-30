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
      id_ciclo?: number;
      nombre?: string;
      orden?: number;
      fecha_inicio?: string | null;
      fecha_fin?: string | null;
      activo?: boolean;
    };

    const idCiclo = Number(body.id_ciclo);
    const nombre = body.nombre?.trim() ?? "";
    const orden = Number(body.orden || 1);
    const fechaInicio = body.fecha_inicio?.trim() || null;
    const fechaFin = body.fecha_fin?.trim() || null;
    const activo = Boolean(body.activo);

    if (!idCiclo || !nombre) {
      return NextResponse.json(
        { error: "Selecciona un ciclo e ingresa el nombre del trimestre." },
        { status: 400 }
      );
    }

    const ownsCycle = await query(
      `SELECT id_ciclo FROM ciclos_escolares WHERE id_ciclo = $1 AND id_profe = $2`,
      [idCiclo, auth.profeId]
    );
    if (ownsCycle.rowCount === 0) {
      return NextResponse.json({ error: "Ciclo no encontrado." }, { status: 404 });
    }

    if (activo) {
      await query(`UPDATE periodos SET activo = FALSE WHERE id_ciclo = $1`, [
        idCiclo,
      ]);
    }

    const res = await query(
      `INSERT INTO periodos (id_ciclo, nombre, orden, fecha_inicio, fecha_fin, activo)
       VALUES ($1, $2, $3, $4::date, $5::date, $6)
       RETURNING id_periodo, id_ciclo, nombre, orden,
                 TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                 TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                 activo`,
      [idCiclo, nombre, orden, fechaInicio, fechaFin, activo]
    );

    return NextResponse.json({ periodo: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/grades/periods]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo crear el periodo."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_periodo?: number;
      nombre?: string;
      orden?: number;
      fecha_inicio?: string | null;
      fecha_fin?: string | null;
      activo?: boolean;
    };

    const idPeriodo = Number(body.id_periodo);
    if (!idPeriodo) {
      return NextResponse.json({ error: "ID de periodo inválido." }, { status: 400 });
    }

    const existing = await query<{ id_ciclo: number }>(
      `SELECT p.id_ciclo
       FROM periodos p
       JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
       WHERE p.id_periodo = $1 AND c.id_profe = $2`,
      [idPeriodo, auth.profeId]
    );

    if (existing.rowCount === 0) {
      return NextResponse.json({ error: "Periodo no encontrado." }, { status: 404 });
    }

    const idCiclo = existing.rows[0].id_ciclo;

    if (body.activo) {
      await query(`UPDATE periodos SET activo = FALSE WHERE id_ciclo = $1`, [
        idCiclo,
      ]);
    }

    const res = await query(
      `UPDATE periodos
       SET nombre = COALESCE($1, nombre),
           orden = COALESCE($2, orden),
           fecha_inicio = $3::date,
           fecha_fin = $4::date,
           activo = COALESCE($5, activo)
       WHERE id_periodo = $6
       RETURNING id_periodo, id_ciclo, nombre, orden,
                 TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                 TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                 activo`,
      [
        body.nombre?.trim() || null,
        body.orden !== undefined ? Number(body.orden) : null,
        body.fecha_inicio?.trim() || null,
        body.fecha_fin?.trim() || null,
        body.activo !== undefined ? Boolean(body.activo) : null,
        idPeriodo,
      ]
    );

    return NextResponse.json({ periodo: res.rows[0] });
  } catch (error) {
    console.error("[PUT /api/grades/periods]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo actualizar el trimestre."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idPeriodo = Number(searchParams.get("id"));
  if (!idPeriodo) {
    return NextResponse.json({ error: "ID de periodo inválido." }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM periodos p
       USING ciclos_escolares c
       WHERE p.id_ciclo = c.id_ciclo
         AND p.id_periodo = $1
         AND c.id_profe = $2`,
      [idPeriodo, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Periodo no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/periods]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar el trimestre."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
