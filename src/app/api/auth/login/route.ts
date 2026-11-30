import { NextResponse } from "next/server";
import { isDatabaseConfigured, query } from "@/core/db/pool";
import { verifyPassword } from "@/core/auth/password";
import { setSessionCookie } from "@/core/auth/session";

interface ProfeRow {
  id_profe: number;
  nombre: string;
  apellido: string;
  usuario: string;
  correo: string | null;
  password: string;
  rol: string;
  activo: boolean;
}

export async function POST(request: Request) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "La base de datos PostgreSQL aún no está configurada en .env.local. Configura tu conexión o entra en Modo Demo.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      identifier?: string;
      usuario?: string;
      correo?: string;
      email?: string;
      password?: string;
    };

    const identifier = (
      body.identifier ??
      body.usuario ??
      body.correo ??
      body.email ??
      ""
    )
      .trim()
      .toLowerCase();
    const password = body.password ?? "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Ingresa tu usuario o correo electrónico y tu contraseña." },
        { status: 400 }
      );
    }

    const result = await query<ProfeRow>(
      `SELECT id_profe, nombre, apellido, usuario, correo, password, rol, activo
       FROM profes
       WHERE LOWER(usuario) = $1 OR LOWER(correo) = $1
       LIMIT 1`,
      [identifier]
    );

    const profe = result.rows[0];
    if (!profe) {
      return NextResponse.json(
        { error: "Usuario/correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    if (!profe.activo) {
      return NextResponse.json(
        { error: "Esta cuenta docente está desactivada." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(password, profe.password);
    if (!valid) {
      return NextResponse.json(
        { error: "Usuario/correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const fullName = `${profe.nombre} ${profe.apellido}`.trim();
    const role = profe.rol === "Admin" ? "admin" : "teacher";

    await setSessionCookie({
      id: String(profe.id_profe),
      username: profe.usuario,
      email: profe.correo ?? profe.usuario,
      fullName,
      role,
      mode: "postgres",
    });

    return NextResponse.json({
      user: {
        id: String(profe.id_profe),
        username: profe.usuario,
        email: profe.correo ?? profe.usuario,
        fullName,
        role,
        mode: "postgres",
      },
    });
  } catch (error) {
    console.error("[POST /api/auth/login]", error);
    return NextResponse.json(
      {
        error:
          "Error al conectar con PostgreSQL. Verifica que ejecutaste el bloque final (ALTER) de database/01_schema.sql en DBeaver.",
      },
      { status: 500 }
    );
  }
}
