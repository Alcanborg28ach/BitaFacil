import { NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/core/db/pool";
import { verifyPassword } from "@/core/auth/password";
import { setSessionCookie } from "@/core/auth/session";

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: "teacher" | "admin";
  is_active: boolean;
}

export async function POST(request: Request) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "La base de datos PostgreSQL aún no está configurada en .env.local. Puedes configurar tu conexión o entrar en Modo Demo.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Ingresa tu correo electrónico y contraseña." },
        { status: 400 }
      );
    }

    const result = await query<UserRow>(
      `SELECT id, email, password_hash, full_name, role, is_active
       FROM public.users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    const user = result.rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: "Esta cuenta está desactivada." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    await setSessionCookie({
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      mode: "postgres",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        mode: "postgres",
      },
    });
  } catch (error) {
    console.error("[POST /api/auth/login]", error);
    return NextResponse.json(
      {
        error:
          "Error al conectar con PostgreSQL. Verifica que ejecutaste database/01_schema.sql en DBeaver.",
      },
      { status: 500 }
    );
  }
}
