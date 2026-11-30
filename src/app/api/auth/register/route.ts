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
      nombre?: string;
      apellido?: string;
      usuario?: string;
      correo?: string;
      password?: string;
    };

    const nombre = body.nombre?.trim() ?? "";
    const apellido = body.apellido?.trim() ?? "";
    const usuario = body.usuario?.trim().toLowerCase() ?? "";
    const correo = body.correo?.trim().toLowerCase() || null;
    const password = body.password ?? "";

    if (nombre.length < 2 || apellido.length < 2) {
      return NextResponse.json(
        { error: "Ingresa tu nombre y apellido (mínimo 2 caracteres cada uno)." },
        { status: 400 }
      );
    }

    if (usuario.length < 3) {
      return NextResponse.json(
        { error: "El nombre de usuario debe tener al menos 3 caracteres." },
        { status: 400 }
      );
    }

    if (correo && (!correo.includes("@") || !correo.includes("."))) {
      return NextResponse.json(
        { error: "El correo electrónico no tiene un formato válido." },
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

      const existingUser = await client.query<{ id_profe: number }>(
        `SELECT id_profe FROM profes
         WHERE LOWER(usuario) = $1 OR ($2::text IS NOT NULL AND LOWER(correo) = $2)
         LIMIT 1`,
        [usuario, correo]
      );

      if (existingUser.rows.length > 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Ya existe un profesor registrado con ese usuario o correo." },
          { status: 409 }
        );
      }

      const inserted = await client.query<{
        id_profe: number;
        nombre: string;
        apellido: string;
        usuario: string;
        correo: string | null;
        rol: string;
      }>(
        `INSERT INTO profes (nombre, apellido, usuario, correo, password, rol, activo)
         VALUES ($1, $2, $3, $4, $5, 'Docente', TRUE)
         RETURNING id_profe, nombre, apellido, usuario, correo, rol`,
        [nombre, apellido, usuario, correo, passwordHash]
      );

      const profe = inserted.rows[0];

      // Inicializa preferencias visuales y configuración base del calendario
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
        email: profe.correo ?? profe.usuario,
        fullName,
        role: profe.rol === "Admin" ? "admin" : "teacher",
        mode: "postgres",
      });

      return NextResponse.json(
        {
          user: {
            id: String(profe.id_profe),
            email: profe.correo ?? profe.usuario,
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
          "No se pudo crear la cuenta. Verifica que ejecutaste el bloque final (ALTER + tablas complementarias) de database/01_schema.sql en DBeaver.",
      },
      { status: 500 }
    );
  }
}
