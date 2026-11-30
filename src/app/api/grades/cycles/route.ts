import { NextResponse } from "next/server";
import { getPool, query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      nombre?: string;
      fecha_inicio?: string;
      fecha_fin?: string;
      activo?: boolean;
      generar_trimestres?: boolean;
    };

    const nombre = body.nombre?.trim() ?? "";
    const fechaInicio = body.fecha_inicio?.trim() ?? "";
    const fechaFin = body.fecha_fin?.trim() ?? "";
    const activo = body.activo ?? true;
    const generarTrimestres = body.generar_trimestres ?? true;

    if (!nombre || !fechaInicio || !fechaFin) {
      return NextResponse.json(
        { error: "Completa el nombre del ciclo y sus fechas de inicio y fin." },
        { status: 400 }
      );
    }

    if (fechaFin <= fechaInicio) {
      return NextResponse.json(
        { error: "La fecha de fin debe ser posterior a la fecha de inicio." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      if (activo) {
        await client.query(
          `UPDATE ciclos_escolares SET activo = FALSE WHERE id_profe = $1`,
          [auth.profeId]
        );
      }

      const inserted = await client.query<{
        id_ciclo: number;
        nombre: string;
        fecha_inicio: string;
        fecha_fin: string;
        activo: boolean;
      }>(
        `INSERT INTO ciclos_escolares (nombre, fecha_inicio, fecha_fin, activo, id_profe)
         VALUES ($1, $2::date, $3::date, $4, $5)
         RETURNING id_ciclo, nombre,
                   TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                   TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
                   activo`,
        [nombre, fechaInicio, fechaFin, activo, auth.profeId]
      );

      const ciclo = inserted.rows[0];

      if (generarTrimestres) {
        const startMs = new Date(`${fechaInicio}T00:00:00Z`).getTime();
        const endMs = new Date(`${fechaFin}T00:00:00Z`).getTime();
        const span = endMs - startMs;
        const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);

        const t1End = startMs + Math.floor(span / 3);
        const t2Start = t1End + 86_400_000;
        const t2End = startMs + Math.floor((span * 2) / 3);
        const t3Start = t2End + 86_400_000;

        await client.query(
          `INSERT INTO periodos (id_ciclo, nombre, orden, fecha_inicio, fecha_fin, activo)
           VALUES
             ($1, 'Trimestre 1', 1, $2::date, $3::date, TRUE),
             ($1, 'Trimestre 2', 2, $4::date, $5::date, FALSE),
             ($1, 'Trimestre 3', 3, $6::date, $7::date, FALSE)`,
          [
            ciclo.id_ciclo,
            fechaInicio,
            fmt(t1End),
            fmt(t2Start),
            fmt(t2End),
            fmt(t3Start),
            fechaFin,
          ]
        );
      }

      await client.query("COMMIT");
      return NextResponse.json({ ciclo }, { status: 201 });
    } catch (txError) {
      await client.query("ROLLBACK");
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[POST /api/grades/cycles]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo crear el ciclo escolar."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_ciclo?: number;
      activo?: boolean;
    };
    const idCiclo = Number(body.id_ciclo);
    if (!idCiclo) {
      return NextResponse.json({ error: "ID de ciclo inválido." }, { status: 400 });
    }

    if (body.activo) {
      await query(
        `UPDATE ciclos_escolares SET activo = FALSE WHERE id_profe = $1`,
        [auth.profeId]
      );
      await query(
        `UPDATE ciclos_escolares SET activo = TRUE WHERE id_ciclo = $1 AND id_profe = $2`,
        [idCiclo, auth.profeId]
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PUT /api/grades/cycles]", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el ciclo." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idCiclo = Number(searchParams.get("id"));
  if (!idCiclo) {
    return NextResponse.json({ error: "ID de ciclo inválido." }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM ciclos_escolares WHERE id_ciclo = $1 AND id_profe = $2`,
      [idCiclo, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Ciclo no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/cycles]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar el ciclo escolar."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
