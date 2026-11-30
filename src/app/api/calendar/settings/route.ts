import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import { requirePostgresTeacher } from "@/modules/grades/server-auth";

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      actividades_por_dia_default?: number;
      dias_laborables?: number[];
      inicio_semana?: number;
    };

    const actDefault = Math.max(
      0,
      Math.min(20, Number(body.actividades_por_dia_default ?? 3))
    );
    const diasLaborables = Array.isArray(body.dias_laborables)
      ? Array.from(
          new Set(
            body.dias_laborables
              .map(Number)
              .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
          )
        ).sort((a, b) => a - b)
      : [1, 2, 3, 4, 5];

    const inicioSemana = body.inicio_semana === 0 ? 0 : 1;

    await query(
      `INSERT INTO calendario_configuracion (
         id_profe, actividades_por_dia_default, dias_laborables, inicio_semana, fecha_actualizacion
       )
       VALUES ($1, $2, $3::smallint[], $4, NOW())
       ON CONFLICT (id_profe) DO UPDATE SET
         actividades_por_dia_default = EXCLUDED.actividades_por_dia_default,
         dias_laborables = EXCLUDED.dias_laborables,
         inicio_semana = EXCLUDED.inicio_semana,
         fecha_actualizacion = NOW()`,
      [auth.profeId, actDefault, diasLaborables, inicioSemana]
    );

    return NextResponse.json({
      ok: true,
      settings: {
        actividades_por_dia_default: actDefault,
        dias_laborables: diasLaborables,
        inicio_semana: inicioSemana,
      },
    });
  } catch (error) {
    console.error("[PUT /api/calendar/settings]", error);
    return NextResponse.json(
      { error: "No se pudo guardar la configuración del calendario." },
      { status: 500 }
    );
  }
}
