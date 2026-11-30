import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

const SUGGESTED_SUBJECTS: { nombre: string; tipo: "Regular" | "Especial" }[] = [
  { nombre: "Español", tipo: "Regular" },
  { nombre: "Matemáticas", tipo: "Regular" },
  { nombre: "Ciencias Naturales", tipo: "Regular" },
  { nombre: "Historia", tipo: "Regular" },
  { nombre: "Geografía", tipo: "Regular" },
  { nombre: "Formación Cívica y Ética", tipo: "Regular" },
  { nombre: "Inglés", tipo: "Especial" },
  { nombre: "Educación Física", tipo: "Especial" },
  { nombre: "Artes", tipo: "Especial" },
];

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      nombre?: string;
      tipo?: "Regular" | "Especial";
      seedSuggested?: boolean;
    };

    if (body.seedSuggested) {
      for (const s of SUGGESTED_SUBJECTS) {
        await query(
          `INSERT INTO materias (nombre, tipo, id_profe)
           VALUES ($1, $2, $3)
           ON CONFLICT (id_profe, nombre, tipo) DO NOTHING`,
          [s.nombre, s.tipo, auth.profeId]
        );
      }
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const nombre = body.nombre?.trim() ?? "";
    const tipo = body.tipo === "Especial" ? "Especial" : "Regular";

    if (nombre.length < 2) {
      return NextResponse.json(
        { error: "Ingresa el nombre de la materia." },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO materias (nombre, tipo, id_profe)
       VALUES ($1, $2, $3)
       RETURNING id_materia, nombre, tipo`,
      [nombre, tipo, auth.profeId]
    );

    return NextResponse.json({ materia: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/grades/subjects]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo crear la materia."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idMateria = Number(searchParams.get("id"));
  if (!idMateria) {
    return NextResponse.json({ error: "ID de materia inválido." }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM materias WHERE id_materia = $1 AND id_profe = $2`,
      [idMateria, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Materia no encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/subjects]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo eliminar la materia."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
