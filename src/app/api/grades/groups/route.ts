import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

const VALID_SHIFTS = new Set(["Matutino", "Vespertino", "Completo", "Nocturno"]);

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_escuela?: number;
      id_ciclo?: number;
      grado?: number;
      seccion?: string;
      turno?: string;
    };

    const idEscuela = Number(body.id_escuela);
    const idCiclo = Number(body.id_ciclo);
    const grado = Number(body.grado);
    const seccion = body.seccion?.trim().toUpperCase() ?? "";
    const turno = body.turno && VALID_SHIFTS.has(body.turno) ? body.turno : "Matutino";

    if (!idEscuela || !idCiclo || !Number.isInteger(grado) || grado <= 0 || !seccion) {
      return NextResponse.json(
        { error: "Selecciona escuela, ciclo, grado (>0) y sección (ej. A)." },
        { status: 400 }
      );
    }

    const ownsCheck = await query(
      `SELECT 1
       FROM escuelas e, ciclos_escolares c
       WHERE e.id_escuela = $1 AND e.id_profe_creador = $3
         AND c.id_ciclo = $2 AND c.id_profe = $3`,
      [idEscuela, idCiclo, auth.profeId]
    );
    if (ownsCheck.rowCount === 0) {
      return NextResponse.json(
        { error: "Escuela o ciclo escolar no válidos para tu cuenta." },
        { status: 404 }
      );
    }

    const res = await query(
      `INSERT INTO grupos (id_escuela, id_ciclo, id_profe_titular, grado, seccion, turno)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id_grupo, id_escuela, id_ciclo, grado, seccion, turno`,
      [idEscuela, idCiclo, auth.profeId, grado, seccion, turno]
    );

    return NextResponse.json({ grupo: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/grades/groups]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo crear el grupo."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idGrupo = Number(searchParams.get("id"));
  if (!idGrupo) {
    return NextResponse.json({ error: "ID de grupo inválido." }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM grupos WHERE id_grupo = $1 AND id_profe_titular = $2`,
      [idGrupo, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Grupo no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/groups]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar el grupo."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
