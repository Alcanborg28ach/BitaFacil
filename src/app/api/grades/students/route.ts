import { NextResponse } from "next/server";
import { getPool, query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

const VALID_STATUS = new Set(["Activo", "Baja", "Egresado"]);

function parseFullNameLine(rawLine: string): {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
} | null {
  const cleaned = rawLine
    .replace(/^\s*\d+[\.\-\)\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;

  const parts = cleaned.split(" ");
  if (parts.length === 1) {
    return { nombre: parts[0], apellidoPaterno: "-", apellidoMaterno: null };
  }
  if (parts.length === 2) {
    return { nombre: parts[0], apellidoPaterno: parts[1], apellidoMaterno: null };
  }
  return {
    nombre: parts.slice(0, parts.length - 2).join(" "),
    apellidoPaterno: parts[parts.length - 2],
    apellidoMaterno: parts[parts.length - 1],
  };
}

export async function GET(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const groupId = Number(searchParams.get("groupId"));
  if (!groupId) {
    return NextResponse.json({ error: "groupId requerido." }, { status: 400 });
  }

  try {
    const res = await query(
      `SELECT i.id_inscripcion, i.id_alumno, i.id_grupo, i.numero_lista, i.estatus,
              a.nombre, a.apellido_paterno, a.apellido_materno,
              a.contacto_uno, a.nombre_contacto_uno
       FROM inscripciones i
       JOIN alumnos a ON a.id_alumno = i.id_alumno
       JOIN grupos g ON g.id_grupo = i.id_grupo
       WHERE i.id_grupo = $1 AND g.id_profe_titular = $2
       ORDER BY LOWER(a.apellido_paterno) ASC, LOWER(COALESCE(a.apellido_materno, '')) ASC, LOWER(a.nombre) ASC`,
      [groupId, auth.profeId]
    );

    return NextResponse.json({ alumnos: res.rows });
  } catch (error) {
    console.error("[GET /api/grades/students]", error);
    return NextResponse.json(
      { error: "Error al cargar los alumnos del grupo." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_grupo?: number;
      nombre?: string;
      apellido_paterno?: string;
      apellido_materno?: string;
      numero_lista?: number | null;
      contacto_uno?: string;
      nombre_contacto_uno?: string;
      bulkLines?: string[];
    };

    const idGrupo = Number(body.id_grupo);
    if (!idGrupo) {
      return NextResponse.json(
        { error: "Selecciona un grupo primero." },
        { status: 400 }
      );
    }

    const ownsGroup = await query(
      `SELECT id_grupo FROM grupos WHERE id_grupo = $1 AND id_profe_titular = $2`,
      [idGrupo, auth.profeId]
    );
    if (ownsGroup.rowCount === 0) {
      return NextResponse.json({ error: "Grupo no encontrado." }, { status: 404 });
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const maxNumRes = await client.query<{ max_num: number | null }>(
        `SELECT MAX(numero_lista) AS max_num FROM inscripciones WHERE id_grupo = $1`,
        [idGrupo]
      );
      let nextListNumber = (maxNumRes.rows[0]?.max_num ?? 0) + 1;

      if (Array.isArray(body.bulkLines) && body.bulkLines.length > 0) {
        let added = 0;
        for (const line of body.bulkLines) {
          const parsed = parseFullNameLine(line);
          if (!parsed) continue;

          const alRes = await client.query<{ id_alumno: number }>(
            `INSERT INTO alumnos (id_profe, nombre, apellido_paterno, apellido_materno)
             VALUES ($1, $2, $3, $4)
             RETURNING id_alumno`,
            [
              auth.profeId,
              parsed.nombre,
              parsed.apellidoPaterno,
              parsed.apellidoMaterno,
            ]
          );

          await client.query(
            `INSERT INTO inscripciones (id_alumno, id_grupo, estatus, numero_lista)
             VALUES ($1, $2, 'Activo', $3)`,
            [alRes.rows[0].id_alumno, idGrupo, nextListNumber++]
          );
          added++;
        }

        await client.query("COMMIT");
        return NextResponse.json({ ok: true, added }, { status: 201 });
      }

      const nombre = body.nombre?.trim() ?? "";
      const apellidoPaterno = body.apellido_paterno?.trim() ?? "";
      const apellidoMaterno = body.apellido_materno?.trim() || null;
      const contactoUno = body.contacto_uno?.trim() || null;
      const nombreContactoUno = body.nombre_contacto_uno?.trim() || null;
      const numLista =
        body.numero_lista !== undefined && body.numero_lista !== null
          ? Number(body.numero_lista)
          : nextListNumber;

      if (!nombre || !apellidoPaterno) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Ingresa al menos nombre y apellido paterno del alumno." },
          { status: 400 }
        );
      }

      const alRes = await client.query<{ id_alumno: number }>(
        `INSERT INTO alumnos (
           id_profe, nombre, apellido_paterno, apellido_materno,
           contacto_uno, nombre_contacto_uno
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id_alumno`,
        [
          auth.profeId,
          nombre,
          apellidoPaterno,
          apellidoMaterno,
          contactoUno,
          nombreContactoUno,
        ]
      );

      await client.query(
        `INSERT INTO inscripciones (id_alumno, id_grupo, estatus, numero_lista)
         VALUES ($1, $2, 'Activo', $3)`,
        [alRes.rows[0].id_alumno, idGrupo, numLista]
      );

      await client.query("COMMIT");
      return NextResponse.json({ ok: true }, { status: 201 });
    } catch (txError) {
      await client.query("ROLLBACK");
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[POST /api/grades/students]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo registrar el alumno."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_inscripcion?: number;
      estatus?: string;
      numero_lista?: number | null;
    };

    const idInscripcion = Number(body.id_inscripcion);
    if (!idInscripcion) {
      return NextResponse.json(
        { error: "ID de inscripción inválido." },
        { status: 400 }
      );
    }

    const estatus =
      body.estatus && VALID_STATUS.has(body.estatus) ? body.estatus : null;

    const res = await query(
      `UPDATE inscripciones i
       SET estatus = COALESCE($1, i.estatus),
           numero_lista = COALESCE($2, i.numero_lista)
       FROM grupos g
       WHERE i.id_grupo = g.id_grupo
         AND i.id_inscripcion = $3
         AND g.id_profe_titular = $4`,
      [
        estatus,
        body.numero_lista !== undefined ? body.numero_lista : null,
        idInscripcion,
        auth.profeId,
      ]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Inscripción no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PUT /api/grades/students]", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el alumno." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const inscripcionId = Number(searchParams.get("inscripcionId"));
  if (!inscripcionId) {
    return NextResponse.json(
      { error: "inscripcionId inválido." },
      { status: 400 }
    );
  }

  try {
    const res = await query(
      `DELETE FROM inscripciones i
       USING grupos g
       WHERE i.id_grupo = g.id_grupo
         AND i.id_inscripcion = $1
         AND g.id_profe_titular = $2`,
      [inscripcionId, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Inscripción no encontrada." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/grades/students]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo quitar al alumno del grupo."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
