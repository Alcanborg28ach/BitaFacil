import { NextResponse } from "next/server";
import { getPool, isDatabaseConfigured } from "@/core/db/pool";
import { hashPassword } from "@/core/auth/password";
import { setSessionCookie } from "@/core/auth/session";

export async function POST(request: Request) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Configura DATABASE_URL en .env.local y ejecuta database/01_schema.sql en DBeaver antes de registrar cuentas reales.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
    };

    const fullName = body.fullName?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Ingresa tu nombre completo (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }

    if (!email.includes("@") || !email.includes(".")) {
      return NextResponse.json(
        { error: "Ingresa un correo electrónico válido." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const existing = await client.query<{ id: string }>(
        "SELECT id FROM public.users WHERE email = $1 LIMIT 1",
        [email]
      );

      if (existing.rows.length > 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Ya existe una cuenta registrada con ese correo." },
          { status: 409 }
        );
      }

      const inserted = await client.query<{
        id: string;
        email: string;
        full_name: string;
        role: "teacher" | "admin";
      }>(
        `INSERT INTO public.users (email, password_hash, full_name, role)
         VALUES ($1, $2, $3, 'teacher')
         RETURNING id, email, full_name, role`,
        [email, passwordHash, fullName]
      );

      const user = inserted.rows[0];

      // Inicializa preferencias visuales y configuración base del calendario
      await client.query(
        `INSERT INTO public.user_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING`,
        [user.id]
      );
      await client.query(
        `INSERT INTO public.calendar_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING`,
        [user.id]
      );

      await client.query("COMMIT");

      await setSessionCookie({
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        mode: "postgres",
      });

      return NextResponse.json(
        {
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            role: user.role,
            mode: "postgres",
          },
        },
        { status: 201 }
      );
    } catch (txError) {
      await client.query("ROLLBACK");
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[POST /api/auth/register]", error);
    return NextResponse.json(
      {
        error:
          "No se pudo crear la cuenta. Verifica la conexión a PostgreSQL y que el esquema 01_schema.sql esté aplicado.",
      },
      { status: 500 }
    );
  }
}
