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

interface PreferencesRow {
  theme_mode: ThemeMode;
  accent_color: string;
  surface_tint: string;
  icon_color_mode: IconColorMode;
  menu_layout: MenuLayout;
  card_radius: CardRadius;
  module_customization: ModuleCustomizationMap;
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  if (session.mode === "demo" || !isDatabaseConfigured()) {
    return NextResponse.json({
      source: "local",
      preferences: DEFAULT_PREFERENCES,
    });
  }

  try {
    const result = await query<PreferencesRow>(
      `SELECT theme_mode, accent_color, surface_tint, icon_color_mode,
              menu_layout, card_radius, module_customization
       FROM public.user_preferences
       WHERE user_id = $1
       LIMIT 1`,
      [session.id]
    );

    const row = result.rows[0];
    if (!row) {
      return NextResponse.json({
        source: "postgres",
        preferences: DEFAULT_PREFERENCES,
      });
    }

    const preferences: UserPreferences = {
      themeMode: row.theme_mode,
      accentColor: row.accent_color,
      surfaceTint: row.surface_tint,
      iconColorMode: row.icon_color_mode,
      menuLayout: row.menu_layout,
      cardRadius: row.card_radius,
      moduleCustomization: row.module_customization ?? {},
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

  if (session.mode === "demo" || !isDatabaseConfigured()) {
    return NextResponse.json({
      saved: true,
      storage: "local",
      preferences: merged,
    });
  }

  try {
    await query(
      `INSERT INTO public.user_preferences (
         user_id, theme_mode, accent_color, surface_tint,
         icon_color_mode, menu_layout, card_radius, module_customization
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       ON CONFLICT (user_id) DO UPDATE SET
         theme_mode = EXCLUDED.theme_mode,
         accent_color = EXCLUDED.accent_color,
         surface_tint = EXCLUDED.surface_tint,
         icon_color_mode = EXCLUDED.icon_color_mode,
         menu_layout = EXCLUDED.menu_layout,
         card_radius = EXCLUDED.card_radius,
         module_customization = EXCLUDED.module_customization`,
      [
        session.id,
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
