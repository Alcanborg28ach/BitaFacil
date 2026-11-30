import { NextResponse } from "next/server";
import { getPool, isDatabaseConfigured } from "@/core/db/pool";
import { hashPassword } from "@/core/auth/password";
import { setSessionCookie } from "@/core/auth/session";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9._-]{3,40}$/;

export async function POST(request: Request) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Configura tus datos de PostgreSQL en .env.local y ejecuta database/01_schema.sql en DBeaver antes de registrar cuentas.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      nombre?: string;
      apellido?: string;
      usuario?: string;
      correo?: string;
      password?: string;
      confirmPassword?: string;
    };

    const nombre = body.nombre?.trim() ?? "";
    const apellido = body.apellido?.trim() ?? "";
    const usuario = body.usuario?.trim().toLowerCase() ?? "";
    const correo = body.correo?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const confirmPassword = body.confirmPassword;

    if (nombre.length < 2 || apellido.length < 2) {
      return NextResponse.json(
        { error: "Ingresa tu nombre y apellido (mínimo 2 caracteres cada uno)." },
        { status: 400 }
      );
    }

    if (!USERNAME_REGEX.test(usuario)) {
      return NextResponse.json(
        {
          error:
            "El usuario debe tener entre 3 y 40 caracteres (solo letras, números, punto, guion o guion bajo, sin espacios).",
        },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(correo)) {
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

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return NextResponse.json(
        { error: "Las contraseñas no coinciden." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const existingUser = await client.query<{
        usuario: string;
        correo: string | null;
      }>(
        `SELECT usuario, correo FROM profes
         WHERE LOWER(usuario) = $1 OR LOWER(correo) = $2
         LIMIT 1`,
        [usuario, correo]
      );

      if (existingUser.rows.length > 0) {
        await client.query("ROLLBACK");
        const conflict = existingUser.rows[0];
        if (conflict.correo?.toLowerCase() === correo) {
          return NextResponse.json(
            { error: "Ya existe una cuenta registrada con ese correo electrónico." },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: "Ese nombre de usuario ya está en uso. Elige otro." },
          { status: 409 }
        );
      }

      const inserted = await client.query<{
        id_profe: number;
        nombre: string;
        apellido: string;
        usuario: string;
        correo: string;
        rol: string;
      }>(
        `INSERT INTO profes (nombre, apellido, usuario, correo, password, rol, activo)
         VALUES ($1, $2, $3, $4, $5, 'Docente', TRUE)
         RETURNING id_profe, nombre, apellido, usuario, correo, rol`,
        [nombre, apellido, usuario, correo, passwordHash]
      );

      const profe = inserted.rows[0];

      await client.query(
        `INSERT INTO profe_preferencias (id_profe) VALUES ($1) ON CONFLICT DO NOTHING`,
        [profe.id_profe]
      );
      await client.query(
        `INSERT INTO calendario_configuracion (id_profe) VALUES ($1) ON CONFLICT DO NOTHING`,
        [profe.id_profe]
      );

      await client.query("COMMIT");

      const fullName = `${profe.nombre} ${profe.apellido}`.trim();

      await setSessionCookie({
        id: String(profe.id_profe),
        username: profe.usuario,
        email: profe.correo,
        fullName,
        role: profe.rol === "Admin" ? "admin" : "teacher",
        mode: "postgres",
      });

      return NextResponse.json(
        {
          user: {
            id: String(profe.id_profe),
            username: profe.usuario,
            email: profe.correo,
            fullName,
            role: profe.rol === "Admin" ? "admin" : "teacher",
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
          "No se pudo crear la cuenta. Verifica la conexión a PostgreSQL y que el bloque final (ALTER) de database/01_schema.sql esté aplicado.",
      },
      { status: 500 }
    );
  }
}
