import { NextResponse } from "next/server";
import { getCurrentSession } from "@/core/auth/session";
import { isDatabaseConfigured } from "@/core/db/pool";

export type AuthTeacherResult =
  | { ok: true; profeId: number }
  | { ok: false; response: NextResponse };

export async function requirePostgresTeacher(): Promise<AuthTeacherResult> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sesión no iniciada." }, { status: 401 }),
    };
  }

  if (session.mode === "demo" || !isDatabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Inicia sesión con una cuenta real conectada a PostgreSQL (BitaFacil) para gestionar tus calificaciones.",
          code: "DEMO_MODE",
        },
        { status: 403 }
      ),
    };
  }

  const profeId = Number(session.id);
  if (!Number.isInteger(profeId) || profeId <= 0) {
    return {
      ok: false,
      response: NextResponse.json({ error: "ID de profesor inválido." }, { status: 400 }),
    };
  }

  return { ok: true, profeId };
}

export function getPgErrorMessage(error: unknown, fallback: string): {
  message: string;
  status: number;
} {
  const pgErr = error as { code?: string; detail?: string; message?: string };
  if (pgErr?.code === "23505") {
    return {
      message: "Ya existe un registro con esos mismos datos (valor duplicado).",
      status: 409,
    };
  }
  if (pgErr?.code === "23503") {
    return {
      message:
        "No se puede eliminar porque tiene registros relacionados (grupos, actividades o calificaciones).",
      status: 409,
    };
  }
  if (pgErr?.code === "23514") {
    return {
      message: "Alguno de los valores ingresados no cumple el rango permitido.",
      status: 400,
    };
  }
  return { message: fallback, status: 500 };
}
