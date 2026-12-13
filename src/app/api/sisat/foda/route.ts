import { NextResponse } from "next/server";
import { query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

const VALID_MOMENTOS = new Set(["Diagnostico", "Aplicacion1", "Aplicacion2"]);

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_grupo?: number;
      id_ciclo?: number;
      momento?: string;
      fortalezas?: string;
      oportunidades?: string;
      debilidades?: string;
      amenazas?: string;
    };

    const idGrupo = Number(body.id_grupo);
    const idCiclo = Number(body.id_ciclo);
    const momento = body.momento ?? "";

    if (!idGrupo || !idCiclo || !VALID_MOMENTOS.has(momento)) {
      return NextResponse.json(
        { error: "Grupo, ciclo o momento inválido para FODA." },
        { status: 400 }
      );
    }

    const owns = await query(
      `SELECT 1 FROM grupos g, ciclos_escolares c
       WHERE g.id_grupo = $1 AND g.id_profe_titular = $3
         AND c.id_ciclo = $2 AND c.id_profe = $3`,
      [idGrupo, idCiclo, auth.profeId]
    );
    if (owns.rowCount === 0) {
      return NextResponse.json(
        { error: "Grupo o ciclo no encontrados." },
        { status: 404 }
      );
    }

    await query(
      `INSERT INTO sisat_foda (
         id_profe, id_grupo, id_ciclo, momento,
         fortalezas, oportunidades, debilidades, amenazas, fecha_actualizacion
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (id_grupo, id_ciclo, momento) DO UPDATE SET
         fortalezas = EXCLUDED.fortalezas,
         oportunidades = EXCLUDED.oportunidades,
         debilidades = EXCLUDED.debilidades,
         amenazas = EXCLUDED.amenazas,
         fecha_actualizacion = NOW()`,
      [
        auth.profeId,
        idGrupo,
        idCiclo,
        momento,
        body.fortalezas ?? "",
        body.oportunidades ?? "",
        body.debilidades ?? "",
        body.amenazas ?? "",
      ]
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PUT /api/sisat/foda]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudo guardar el FODA."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
