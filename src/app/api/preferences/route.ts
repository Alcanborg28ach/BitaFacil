import { NextResponse } from "next/server";
import { getCurrentSession } from "@/core/auth/session";
import { isDatabaseConfigured, query } from "@/core/db/pool";
import {
  DEFAULT_PREFERENCES,
  type CardRadius,
  type IconColorMode,
  type MenuLayout,
  type ModuleCustomizationMap,
  type ThemeMode,
  type UserPreferences,
} from "@/core/theme/types";

interface ProfePreferenciasRow {
  tema: ThemeMode;
  color_acento: string;
  tinte_fondo: string;
  modo_color_iconos: IconColorMode;
  vista_menu: MenuLayout;
  borde_tarjetas: CardRadius;
  personalizacion_modulos: ModuleCustomizationMap;
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const profeId = Number(session.id);
  if (session.mode === "demo" || !isDatabaseConfigured() || Number.isNaN(profeId)) {
    return NextResponse.json({
      source: "local",
      preferences: DEFAULT_PREFERENCES,
    });
  }

  try {
    const result = await query<ProfePreferenciasRow>(
      `SELECT tema, color_acento, tinte_fondo, modo_color_iconos,
              vista_menu, borde_tarjetas, personalizacion_modulos
       FROM profe_preferencias
       WHERE id_profe = $1
       LIMIT 1`,
      [profeId]
    );

    const row = result.rows[0];
    if (!row) {
      return NextResponse.json({
        source: "postgres",
        preferences: DEFAULT_PREFERENCES,
      });
    }

    const preferences: UserPreferences = {
      themeMode: row.tema,
      accentColor: row.color_acento,
      surfaceTint: row.tinte_fondo,
      iconColorMode: row.modo_color_iconos,
      menuLayout: row.vista_menu,
      cardRadius: row.borde_tarjetas,
      moduleCustomization: row.personalizacion_modulos ?? {},
    };

    return NextResponse.json({ source: "postgres", preferences });
  } catch (error) {
    console.error("[GET /api/preferences]", error);
    return NextResponse.json({
      source: "fallback",
      preferences: DEFAULT_PREFERENCES,
    });
  }
}

export async function PUT(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = (await request.json()) as Partial<UserPreferences>;
  const merged: UserPreferences = {
    themeMode: body.themeMode ?? DEFAULT_PREFERENCES.themeMode,
    accentColor: body.accentColor ?? DEFAULT_PREFERENCES.accentColor,
    surfaceTint: body.surfaceTint ?? DEFAULT_PREFERENCES.surfaceTint,
    iconColorMode: body.iconColorMode ?? DEFAULT_PREFERENCES.iconColorMode,
    menuLayout: body.menuLayout ?? DEFAULT_PREFERENCES.menuLayout,
    cardRadius: body.cardRadius ?? DEFAULT_PREFERENCES.cardRadius,
    moduleCustomization:
      body.moduleCustomization ?? DEFAULT_PREFERENCES.moduleCustomization,
  };

  const profeId = Number(session.id);
  if (session.mode === "demo" || !isDatabaseConfigured() || Number.isNaN(profeId)) {
    return NextResponse.json({
      saved: true,
      storage: "local",
      preferences: merged,
    });
  }

  try {
    await query(
      `INSERT INTO profe_preferencias (
         id_profe, tema, color_acento, tinte_fondo,
         modo_color_iconos, vista_menu, borde_tarjetas,
         personalizacion_modulos, fecha_actualizacion
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW())
       ON CONFLICT (id_profe) DO UPDATE SET
         tema = EXCLUDED.tema,
         color_acento = EXCLUDED.color_acento,
         tinte_fondo = EXCLUDED.tinte_fondo,
         modo_color_iconos = EXCLUDED.modo_color_iconos,
         vista_menu = EXCLUDED.vista_menu,
         borde_tarjetas = EXCLUDED.borde_tarjetas,
         personalizacion_modulos = EXCLUDED.personalizacion_modulos,
         fecha_actualizacion = NOW()`,
      [
        profeId,
        merged.themeMode,
        merged.accentColor,
        merged.surfaceTint,
        merged.iconColorMode,
        merged.menuLayout,
        merged.cardRadius,
        JSON.stringify(merged.moduleCustomization),
      ]
    );

    return NextResponse.json({
      saved: true,
      storage: "postgres",
      preferences: merged,
    });
  } catch (error) {
    console.error("[PUT /api/preferences]", error);
    return NextResponse.json(
      { error: "No se pudieron guardar las preferencias en PostgreSQL." },
      { status: 500 }
    );
  }
}
