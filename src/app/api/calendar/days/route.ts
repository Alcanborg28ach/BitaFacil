import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";
import type { DayType } from "@/modules/calendar/types";

const VALID_DAY_TYPES = new Set<DayType>([
  "Normal",
  "Asueto",
  "DiaLibre",
  "CTE",
  "Examen",
  "Especial",
]);

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      fecha?: string;
      id_escuela?: number | null;
      id_ciclo?: number | null;
      tipo_dia?: DayType;
      titulo?: string | null;
      notas?: string | null;
      limite_actividades?: number | null;
      color?: string | null;
    };

    const fecha = body.fecha?.trim() ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return NextResponse.json(
        { error: "Fecha inválida (formato YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const tipoDia: DayType =
      body.tipo_dia && VALID_DAY_TYPES.has(body.tipo_dia)
        ? body.tipo_dia
        : "Normal";
    const idEscuela = body.id_escuela ? Number(body.id_escuela) : null;
    const idCiclo = body.id_ciclo ? Number(body.id_ciclo) : null;
    const titulo = body.titulo?.trim() || null;
    const notas = body.notas?.trim() || null;
    const color = body.color?.trim() || null;

    let limite: number | null = null;
    if (
      body.limite_actividades !== null &&
      body.limite_actividades !== undefined &&
      String(body.limite_actividades).trim() !== ""
    ) {
      limite = Math.max(0, Math.min(20, Number(body.limite_actividades)));
    }

    if (idEscuela !== null) {
      const ownsSchool = await query(
        `SELECT 1 FROM escuelas WHERE id_escuela = $1 AND id_profe_creador = $2`,
        [idEscuela, auth.profeId]
      );
      if (ownsSchool.rowCount === 0) {
        return NextResponse.json(
          { error: "Escuela no válida." },
          { status: 404 }
        );
      }

      const res = await query(
        `INSERT INTO calendario_dias (
           id_profe, id_ciclo, id_escuela, fecha, tipo_dia,
           titulo, notas, limite_actividades, color
         )
         VALUES ($1, $2, $3, $4::date, $5, $6, $7, $8, $9)
         ON CONFLICT (id_profe, id_escuela, fecha) WHERE id_escuela IS NOT NULL
         DO UPDATE SET
           id_ciclo = EXCLUDED.id_ciclo,
           tipo_dia = EXCLUDED.tipo_dia,
           titulo = EXCLUDED.titulo,
           notas = EXCLUDED.notas,
           limite_actividades = EXCLUDED.limite_actividades,
           color = EXCLUDED.color
         RETURNING id_dia, id_ciclo, id_escuela,
                   TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha,
                   tipo_dia, titulo, notas, limite_actividades, color`,
        [
          auth.profeId,
          idCiclo,
          idEscuela,
          fecha,
          tipoDia,
          titulo,
          notas,
          limite,
          color,
        ]
      );
      return NextResponse.json({ day: res.rows[0] });
    }

    const res = await query(
      `INSERT INTO calendario_dias (
         id_profe, id_ciclo, id_escuela, fecha, tipo_dia,
         titulo, notas, limite_actividades, color
       )
       VALUES ($1, $2, NULL, $3::date, $4, $5, $6, $7, $8)
       ON CONFLICT (id_profe, fecha) WHERE id_escuela IS NULL
       DO UPDATE SET
         id_ciclo = EXCLUDED.id_ciclo,
         tipo_dia = EXCLUDED.tipo_dia,
         titulo = EXCLUDED.titulo,
         notas = EXCLUDED.notas,
         limite_actividades = EXCLUDED.limite_actividades,
         color = EXCLUDED.color
       RETURNING id_dia, id_ciclo, id_escuela,
                 TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha,
                 tipo_dia, titulo, notas, limite_actividades, color`,
      [auth.profeId, idCiclo, fecha, tipoDia, titulo, notas, limite, color]
    );

    return NextResponse.json({ day: res.rows[0] });
  } catch (error) {
    console.error("[PUT /api/calendar/days]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo guardar la modificación del día."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      year?: number;
      seedHolidays?: boolean;
    };

    if (!body.seedHolidays) {
      return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
    }

    const year = Number(body.year) || new Date().getFullYear();
    const holidays = [
      { fecha: `${year}-01-01`, titulo: "Año Nuevo", tipo: "Asueto" },
      { fecha: `${year}-02-05`, titulo: "Día de la Constitución", tipo: "Asueto" },
      { fecha: `${year}-03-21`, titulo: "Natalicio de Benito Juárez", tipo: "Asueto" },
      { fecha: `${year}-05-01`, titulo: "Día del Trabajo", tipo: "Asueto" },
      { fecha: `${year}-05-15`, titulo: "Día del Maestro", tipo: "Asueto" },
      { fecha: `${year}-09-16`, titulo: "Día de la Independencia", tipo: "Asueto" },
      { fecha: `${year}-11-20`, titulo: "Revolución Mexicana", tipo: "Asueto" },
      { fecha: `${year}-12-25`, titulo: "Navidad", tipo: "Asueto" },
    ];

    for (const h of holidays) {
      await query(
        `INSERT INTO calendario_dias (
           id_profe, id_escuela, fecha, tipo_dia, titulo, limite_actividades, color
         )
         VALUES ($1, NULL, $2::date, $3, $4, 0, '#EF4444')
         ON CONFLICT (id_profe, fecha) WHERE id_escuela IS NULL DO NOTHING`,
        [auth.profeId, h.fecha, h.tipo, h.titulo]
      );
    }

    return NextResponse.json({ ok: true, count: holidays.length }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/calendar/days]", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los días de asueto." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const idDia = Number(searchParams.get("id"));
  if (!idDia) {
    return NextResponse.json({ error: "ID de día inválido." }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM calendario_dias WHERE id_dia = $1 AND id_profe = $2`,
      [idDia, auth.profeId]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ error: "Día no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/calendar/days]", error);
    return NextResponse.json(
      { error: "No se pudo restaurar el día." },
      { status: 500 }
    );
  }
}
