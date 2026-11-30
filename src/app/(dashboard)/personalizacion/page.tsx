"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Database,
  Eye,
  EyeOff,
  Grid2X2,
  LayoutGrid,
  List,
  Loader2,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
} from "lucide-react";
import { useThemePreferences } from "@/core/theme/ThemeProvider";
import {
  ACCENT_PRESETS,
  SURFACE_TINTS,
  type CardRadius,
  type IconColorMode,
  type MenuLayout,
  type ThemeMode,
} from "@/core/theme/types";
import { AVAILABLE_ICONS, DynamicIcon } from "@/components/icons/DynamicIcon";

export default function PersonalizacionPage() {
  const {
    preferences,
    resolvedModules,
    saveStatus,
    storageMode,
    updatePreferences,
    updateModuleCustomization,
    moveModuleOrder,
    resetPreferences,
  } = useThemePreferences();

  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    resolvedModules[0]?.id ?? "grades"
  );

  const activeModule =
    resolvedModules.find((m) => m.id === selectedModuleId) ??
    resolvedModules[0];

  return (
    <div className="space-y-8">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-semibold bf-accent-text hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al menú de módulos
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Personalizar Vista
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Adapta los colores, iconos, diseño del menú y orden de tus módulos.
            Los cambios se aplican al instante.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Estado de guardado */}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            {saveStatus === "saving" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin bf-accent-text" />
                Guardando...
              </>
            ) : (
              <>
                {storageMode === "postgres" ? (
                  <Database className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                )}
                {storageMode === "postgres"
                  ? "Sincronizado en PostgreSQL"
                  : "Guardado en navegador"}
              </>
            )}
          </span>

          <button
            type="button"
            onClick={resetPreferences}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restablecer
          </button>
        </div>
      </div>

      {/* Sección 1: Tema, Colores y Diseño General */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tarjeta: Modo y Fondo */}
        <section className="bf-card border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-6 shadow-sm">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Tema y Colores Globales
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Define el tono general y el color principal de BitaFácil.
            </p>
          </div>

          {/* Modo Claro / Oscuro / Sistema */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Modo de apariencia
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "light", label: "Claro", icon: <Sun className="h-4 w-4" /> },
                  { id: "dark", label: "Oscuro", icon: <Moon className="h-4 w-4" /> },
                  {
                    id: "system",
                    label: "Sistema",
                    icon: <Monitor className="h-4 w-4" />,
                  },
                ] as { id: ThemeMode; label: string; icon: React.ReactNode }[]
              ).map((item) => {
                const active = preferences.themeMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updatePreferences({ themeMode: item.id })}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? "bf-accent-soft-bg bf-accent-text border-current"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color de acento */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Color principal (acento)
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <span>Libre:</span>
                <input
                  type="color"
                  value={preferences.accentColor}
                  onChange={(e) =>
                    updatePreferences({ accentColor: e.target.value })
                  }
                  className="h-7 w-9 cursor-pointer rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                  aria-label="Seleccionar color de acento libre"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected =
                  preferences.accentColor.toLowerCase() ===
                  preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => updatePreferences({ accentColor: preset.hex })}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tinte del fondo */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tono del fondo
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SURFACE_TINTS.map((tint) => {
                const active = preferences.surfaceTint === tint.id;
                return (
                  <button
                    key={tint.id}
                    type="button"
                    onClick={() => updatePreferences({ surfaceTint: tint.id })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? "bf-accent-soft-bg bf-accent-text border-current"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-slate-300 dark:border-slate-700 shrink-0"
                      style={{ backgroundColor: tint.lightBg }}
                    />
                    <span className="truncate">{tint.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tarjeta: Estilo de Vistas e Iconos */}
        <section className="bf-card border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-6 shadow-sm">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Vistas, Bordes e Iconos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cambia cómo se muestran las tarjetas y cómo se colorean los iconos.
            </p>
          </div>

          {/* Vista del menú */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Diseño del menú de módulos
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "grid",
                    label: "Tarjetas",
                    icon: <LayoutGrid className="h-4 w-4" />,
                  },
                  { id: "list", label: "Lista", icon: <List className="h-4 w-4" /> },
                  {
                    id: "compact",
                    label: "Compacta",
                    icon: <Grid2X2 className="h-4 w-4" />,
                  },
                ] as { id: MenuLayout; label: string; icon: React.ReactNode }[]
              ).map((layout) => {
                const active = preferences.menuLayout === layout.id;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() => updatePreferences({ menuLayout: layout.id })}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? "bf-accent-soft-bg bf-accent-text border-current"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {layout.icon}
                    {layout.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color de iconos */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Modo de color de iconos
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: "custom", label: "Color por módulo" },
                  { id: "accent", label: "Mismo acento" },
                  { id: "monochrome", label: "Monocromático" },
                ] as { id: IconColorMode; label: string }[]
              ).map((mode) => {
                const active = preferences.iconColorMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updatePreferences({ iconColorMode: mode.id })}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? "bf-accent-soft-bg bf-accent-text border-current"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Estilo de bordes */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Estilo de esquinas de tarjetas
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "sharp", label: "Recto" },
                  { id: "rounded", label: "Suave" },
                  { id: "pill", label: "Redondeado" },
                ] as { id: CardRadius; label: string }[]
              ).map((r) => {
                const active = preferences.cardRadius === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => updatePreferences({ cardRadius: r.id })}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? "bf-accent-soft-bg bf-accent-text border-current"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Sección 2: Personalización Individual por Módulo */}
      <section className="bf-card border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 shadow-sm space-y-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Personalizar Icono, Color y Orden por Módulo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Selecciona un módulo a la izquierda para cambiar su icono, su color
            propio o su posición en el menú.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Lista de módulos ordenable */}
          <div className="lg:col-span-5 space-y-2">
            {resolvedModules.map((mod, index) => {
              const isSelected = activeModule?.id === mod.id;
              return (
                <div
                  key={mod.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                    isSelected
                      ? "bf-accent-soft-bg border-current bf-accent-text"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedModuleId(mod.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${mod.resolvedColor}20`,
                        border: `1px solid ${mod.resolvedColor}33`,
                      }}
                    >
                      <DynamicIcon
                        name={mod.resolvedIcon}
                        color={mod.resolvedColor}
                        className="h-4 w-4"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {mod.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {mod.resolvedVisible ? "Visible en menú" : "Oculto"}
                      </p>
                    </div>
                  </button>

                  {/* Controles de orden y visibilidad */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveModuleOrder(mod.id, "up")}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="Subir en el menú"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === resolvedModules.length - 1}
                      onClick={() => moveModuleOrder(mod.id, "down")}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="Bajar en el menú"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {mod.canHide && (
                      <button
                        type="button"
                        onClick={() =>
                          updateModuleCustomization(mod.id, {
                            visible: !mod.resolvedVisible,
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                        title={
                          mod.resolvedVisible
                            ? "Ocultar del menú"
                            : "Mostrar en el menú"
                        }
                      >
                        {mod.resolvedVisible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-amber-500" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Editor del módulo seleccionado */}
          {activeModule && (
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-5 space-y-5">
              {/* Vista previa en vivo de la tarjeta */}
              <div className="flex items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm"
                  style={{
                    backgroundColor: `${activeModule.resolvedColor}22`,
                    border: `1px solid ${activeModule.resolvedColor}44`,
                  }}
                >
                  <DynamicIcon
                    name={activeModule.resolvedIcon}
                    color={activeModule.resolvedColor}
                    className="h-7 w-7"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Editando módulo
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {activeModule.name}
                  </h3>
                </div>
              </div>

              {/* Color del módulo */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Color del módulo
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <span>Color libre:</span>
                    <input
                      type="color"
                      value={
                        preferences.moduleCustomization[activeModule.id]
                          ?.color ?? activeModule.defaultColor
                      }
                      onChange={(e) => {
                        updateModuleCustomization(activeModule.id, {
                          color: e.target.value,
                        });
                        if (preferences.iconColorMode !== "custom") {
                          updatePreferences({ iconColorMode: "custom" });
                        }
                      }}
                      className="h-7 w-9 cursor-pointer rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </label>
                </div>

                {preferences.iconColorMode !== "custom" && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Al elegir un color propio aquí, el modo de iconos cambiará
                    automáticamente a &ldquo;Color por módulo&rdquo;.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {ACCENT_PRESETS.map((preset) => {
                    const currentHex =
                      preferences.moduleCustomization[activeModule.id]?.color ??
                      activeModule.defaultColor;
                    const isSelected =
                      currentHex.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => {
                          updateModuleCustomization(activeModule.id, {
                            color: preset.hex,
                          });
                          if (preferences.iconColorMode !== "custom") {
                            updatePreferences({ iconColorMode: "custom" });
                          }
                        }}
                        className={`h-8 w-8 rounded-full flex items-center justify-center transition ${
                          isSelected
                            ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105"
                            : "hover:scale-105"
                        }`}
                        style={{ backgroundColor: preset.hex }}
                        title={preset.name}
                      >
                        {isSelected && (
                          <Check className="h-4 w-4 text-white drop-shadow" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selector de icono */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Icono del módulo
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {AVAILABLE_ICONS.map((iconOpt) => {
                    const active = activeModule.resolvedIcon === iconOpt.name;
                    return (
                      <button
                        key={iconOpt.name}
                        type="button"
                        onClick={() =>
                          updateModuleCustomization(activeModule.id, {
                            icon: iconOpt.name,
                          })
                        }
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-[11px] font-medium transition ${
                          active
                            ? "bf-accent-soft-bg bf-accent-text border-current"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300"
                        }`}
                      >
                        <DynamicIcon
                          name={iconOpt.name}
                          color={active ? activeModule.resolvedColor : undefined}
                          className="h-5 w-5"
                        />
                        <span className="truncate max-w-full">
                          {iconOpt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
