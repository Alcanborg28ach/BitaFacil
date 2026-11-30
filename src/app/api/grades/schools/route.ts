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
      nombre?: string;
      clave_trabajo?: string;
      direccion?: string;
    };

    const nombre = body.nombre?.trim() ?? "";
    const claveTrabajo = body.clave_trabajo?.trim().toUpperCase() ?? "";
    const direccion = body.direccion?.trim() || null;

    if (nombre.length < 2) {
      return NextResponse.json(
        { error: "Ingresa el nombre de la escuela." },
        { status: 400 }
      );
    }

    if (claveTrabajo.length < 2) {
      return NextResponse.json(
        { error: "Ingresa la clave de trabajo (CCT o identificador)." },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO escuelas (nombre, clave_trabajo, direccion, id_profe_creador)
       VALUES ($1, $2, $3, $4)
       RETURNING id_escuela, nombre, clave_trabajo, direccion`,
      [nombre, claveTrabajo, direccion, auth.profeId]
    );

    return NextResponse.json({ escuela: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/grades/schools]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo registrar la escuela."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_escuela?: number;
      nombre?: string;
      clave_trabajo?: string;
      direccion?: string;
    };

    const idEscuela = Number(body.id_escuela);
    const nombre = body.nombre?.trim() ?? "";
    const claveTrabajo = body.clave_trabajo?.trim().toUpperCase() ?? "";
    const direccion = body.direccion?.trim() || null;

    if (!idEscuela || nombre.length < 2 || claveTrabajo.length < 2) {
      return NextResponse.json(
        { error: "Datos incompletos para actualizar la escuela." },
        { status: 400 }
      );
    }

    const res = await query(
      `UPDATE escuelas
       SET nombre = $1, clave_trabajo = $2, direccion = $3
       WHERE id_escuela = $4 AND id_profe_creador = $5
       RETURNING id_escuela, nombre, clave_trabajo, direccion`,
      [nombre, claveTrabajo, direccion, idEscuela, auth.profeId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Escuela no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ escuela: res.rows[0] });
  } catch (error) {
    console.error("[PUT /api/grades/schools]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo actualizar la escuela."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idEscuela = Number(searchParams.get("id"));
  if (!idEscuela) {
    return NextResponse.json({ error: "ID de escuela inválido." }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM escuelas
       WHERE id_escuela = $1 AND id_profe_creador = $2`,
      [idEscuela, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Escuela no encontrada." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/schools]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar la escuela."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
