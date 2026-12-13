import { NextResponse } from "next/server";
import { getPool, query } from "@/core/db/pool";
import {
  getPgErrorMessage,
  requirePostgresTeacher,
} from "@/modules/grades/server-auth";

const VALID_MOMENTOS = new Set(["Diagnostico", "Aplicacion1", "Aplicacion2"]);

function sanitizeScore(val: number | null | undefined): number | null {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
  const n = Number(val);
  if (n < 0 || n > 10) return null;
  return Math.round(n * 10) / 10;
}

export async function GET(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const groupIdParam = searchParams.get("groupId");
  const cicloIdParam = searchParams.get("cicloId");

  const { profeId } = auth;

  try {
    const [gruposRes, ciclosRes] = await Promise.all([
      query<{
        id_grupo: number;
        id_ciclo: number;
        label: string;
        escuela_nombre: string;
      }>(
        `SELECT g.id_grupo, g.id_ciclo,
                (g.grado || '° ' || g.seccion || ' (' || g.turno || ')') AS label,
                e.nombre AS escuela_nombre
         FROM grupos g
         JOIN escuelas e ON e.id_escuela = g.id_escuela
         WHERE g.id_profe_titular = $1
         ORDER BY g.grado ASC, g.seccion ASC`,
        [profeId]
      ),
      query<{ id_ciclo: number; nombre: string; activo: boolean }>(
        `SELECT id_ciclo, nombre, activo
         FROM ciclos_escolares
         WHERE id_profe = $1
         ORDER BY activo DESC, fecha_inicio DESC`,
        [profeId]
      ),
    ]);

    const grupos = gruposRes.rows;
    const ciclos = ciclosRes.rows;

    const selectedGroup =
      grupos.find((g) => g.id_grupo === Number(groupIdParam)) ?? grupos[0] ?? null;
    const selectedCicloId = cicloIdParam
      ? Number(cicloIdParam)
      : selectedGroup?.id_ciclo ?? ciclos[0]?.id_ciclo ?? null;

    if (!selectedGroup || !selectedCicloId) {
      return NextResponse.json({
        grupos,
        ciclos,
        selectedGroupId: null,
        selectedCicloId: null,
        alumnos: [],
        resultados: [],
        fodas: [],
      });
    }

    const [alumnosRes, resultadosRes, fodasRes] = await Promise.all([
      query(
        `SELECT i.id_alumno, a.nombre, a.apellido_paterno, a.apellido_materno
         FROM inscripciones i
         JOIN alumnos a ON a.id_alumno = i.id_alumno
         WHERE i.id_grupo = $1 AND i.estatus = 'Activo'
         ORDER BY LOWER(a.apellido_paterno) ASC, LOWER(COALESCE(a.apellido_materno, '')) ASC, LOWER(a.nombre) ASC`,
        [selectedGroup.id_grupo]
      ),
      query(
        `SELECT id_sisat, id_alumno, momento,
                lectura::float8 AS lectura,
                produccion_textos::float8 AS produccion_textos,
                calculo_mental::float8 AS calculo_mental,
                observaciones
         FROM sisat_resultados
         WHERE id_profe = $1 AND id_grupo = $2 AND id_ciclo = $3`,
        [profeId, selectedGroup.id_grupo, selectedCicloId]
      ),
      query(
        `SELECT id_foda, momento, fortalezas, oportunidades, debilidades, amenazas
         FROM sisat_foda
         WHERE id_profe = $1 AND id_grupo = $2 AND id_ciclo = $3`,
        [profeId, selectedGroup.id_grupo, selectedCicloId]
      ),
    ]);

    return NextResponse.json({
      grupos,
      ciclos,
      selectedGroupId: selectedGroup.id_grupo,
      selectedCicloId,
      alumnos: alumnosRes.rows,
      resultados: resultadosRes.rows,
      fodas: fodasRes.rows,
    });
  } catch (error) {
    console.error("[GET /api/sisat]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "Error al cargar SisAT. Verifica que ejecutaste el Bloque 2 de database/01_schema.sql en DBeaver."
    );
    return NextResponse.json({ error: message }, { status });
  }
}

interface SisatEntryInput {
  id_alumno: number;
  lectura: number | null;
  produccion_textos: number | null;
  calculo_mental: number | null;
  observaciones?: string | null;
}

export async function PUT(request: Request) {
  const auth = await requirePostgresTeacher();
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      id_grupo?: number;
      id_ciclo?: number;
      momento?: string;
      entries?: SisatEntryInput[];
    };

    const idGrupo = Number(body.id_grupo);
    const idCiclo = Number(body.id_ciclo);
    const momento = body.momento ?? "";
    const entries = body.entries ?? [];

    if (!idGrupo || !idCiclo || !VALID_MOMENTOS.has(momento) || !Array.isArray(entries)) {
      return NextResponse.json(
        { error: "Datos incompletos para guardar resultados de SisAT." },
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
        { error: "Grupo o ciclo no válidos." },
        { status: 404 }
      );
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      let saved = 0;
      for (const e of entries) {
        const idAlumno = Number(e.id_alumno);
        if (!idAlumno) continue;

        await client.query(
          `INSERT INTO sisat_resultados (
             id_profe, id_grupo, id_ciclo, id_alumno, momento,
             lectura, produccion_textos, calculo_mental, observaciones, fecha_actualizacion
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
           ON CONFLICT (id_grupo, id_ciclo, id_alumno, momento) DO UPDATE SET
             lectura = EXCLUDED.lectura,
             produccion_textos = EXCLUDED.produccion_textos,
             calculo_mental = EXCLUDED.calculo_mental,
             observaciones = EXCLUDED.observaciones,
             fecha_actualizacion = NOW()`,
          [
            auth.profeId,
            idGrupo,
            idCiclo,
            idAlumno,
            momento,
            sanitizeScore(e.lectura),
            sanitizeScore(e.produccion_textos),
            sanitizeScore(e.calculo_mental),
            e.observaciones?.trim() || null,
          ]
        );
        saved++;
      }

      await client.query("COMMIT");
      return NextResponse.json({ ok: true, saved });
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[PUT /api/sisat]", error);
    const { message, status } = getPgErrorMessage(
      error,
      "No se pudieron guardar los resultados de SisAT."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
