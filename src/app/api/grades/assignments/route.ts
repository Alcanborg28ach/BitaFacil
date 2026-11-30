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
      id_grupo?: number;
      id_materia?: number;
    };

    const idGrupo = Number(body.id_grupo);
    const idMateria = Number(body.id_materia);

    if (!idGrupo || !idMateria) {
      return NextResponse.json(
        { error: "Selecciona un grupo y una materia." },
        { status: 400 }
      );
    }

    const owns = await query(
      `SELECT 1
       FROM grupos g, materias m
       WHERE g.id_grupo = $1 AND g.id_profe_titular = $3
         AND m.id_materia = $2 AND m.id_profe = $3`,
      [idGrupo, idMateria, auth.profeId]
    );

    if (owns.rowCount === 0) {
      return NextResponse.json(
        { error: "Grupo o materia no encontrados." },
        { status: 404 }
      );
    }

    const res = await query(
      `INSERT INTO grupo_materias (id_grupo, id_materia, id_profe)
       VALUES ($1, $2, $3)
       RETURNING id_asignacion, id_grupo, id_materia`,
      [idGrupo, idMateria, auth.profeId]
    );

    return NextResponse.json({ asignacion: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/grades/assignments]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo asignar la materia al grupo."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idAsignacion = Number(searchParams.get("id"));
  if (!idAsignacion) {
    return NextResponse.json(
      { error: "ID de asignación inválido." },
      { status: 400 }
    );
  }

  try {
    const res = await query(
      `DELETE FROM grupo_materias
       WHERE id_asignacion = $1 AND id_profe = $2`,
      [idAsignacion, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Asignación no encontrada." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/assignments]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo quitar la materia del grupo."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
