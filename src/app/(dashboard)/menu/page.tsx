"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  EyeOff,
  Grid2X2,
  LayoutGrid,
  List,
  Palette,
} from "lucide-react";
import { useThemePreferences } from "@/core/theme/ThemeProvider";
import { DynamicIcon } from "@/components/icons/DynamicIcon";
import type { MenuLayout } from "@/core/theme/types";

const LAYOUT_OPTIONS: { id: MenuLayout; label: string; icon: React.ReactNode }[] = [
  { id: "grid", label: "Tarjetas", icon: <LayoutGrid className="h-4 w-4" /> },
  { id: "list", label: "Lista", icon: <List className="h-4 w-4" /> },
  { id: "compact", label: "Compacta", icon: <Grid2X2 className="h-4 w-4" /> },
];

export default function MenuPage() {
  const { preferences, resolvedModules, updatePreferences } =
    useThemePreferences();

  const visibleModules = resolvedModules.filter((m) => m.resolvedVisible);
  const hiddenCount = resolvedModules.length - visibleModules.length;

  const todayFormatted = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-8">
      {/* Encabezado y controles rápidos de vista */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider bf-accent-text capitalize">
            {todayFormatted}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Menú de Módulos
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Elige el módulo en el que deseas trabajar o personaliza el orden,
            colores e iconos de tu tablero.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Selector rápido de vista */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-sm">
            {LAYOUT_OPTIONS.map((opt) => {
              const active = preferences.menuLayout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updatePreferences({ menuLayout: opt.id })}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bf-accent-bg text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                  title={`Vista ${opt.label}`}
                >
                  {opt.icon}
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/personalizacion"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition"
          >
            <Palette className="h-4 w-4 bf-accent-text" />
            Personalizar vista
          </Link>
        </div>
      </section>

      {/* Grid / Lista / Compacta de módulos */}
      {preferences.menuLayout === "grid" && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleModules.map((mod) => (
            <Link
              key={mod.id}
              href={mod.href}
              className="group bf-card relative flex flex-col justify-between border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl transition-transform group-hover:scale-105"
                    style={{
                      backgroundColor: `${mod.resolvedColor}1F`,
                      border: `1px solid ${mod.resolvedColor}33`,
                    }}
                  >
                    <DynamicIcon
                      name={mod.resolvedIcon}
                      color={mod.resolvedColor}
                      className="h-6 w-6"
                    />
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      mod.status === "active"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : mod.status === "next"
                        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {mod.badgeLabel}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-accent transition">
                  {mod.name}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {mod.shortDescription}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-semibold">
                <span style={{ color: mod.resolvedColor }}>Abrir módulo</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  style={{ color: mod.resolvedColor }}
                />
              </div>
            </Link>
          ))}
        </section>
      )}

      {preferences.menuLayout === "list" && (
        <section className="space-y-3">
          {visibleModules.map((mod) => (
            <Link
              key={mod.id}
              href={mod.href}
              className="group bf-card flex items-center justify-between gap-4 border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:px-6 shadow-sm hover:shadow-md transition"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `${mod.resolvedColor}1F`,
                    border: `1px solid ${mod.resolvedColor}33`,
                  }}
                >
                  <DynamicIcon
                    name={mod.resolvedIcon}
                    color={mod.resolvedColor}
                    className="h-5 w-5"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {mod.name}
                    </h2>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {mod.badgeLabel}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 truncate mt-0.5">
                    {mod.shortDescription}
                  </p>
                </div>
              </div>

              <ArrowRight
                className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1"
                style={{ color: mod.resolvedColor }}
              />
            </Link>
          ))}
        </section>
      )}

      {preferences.menuLayout === "compact" && (
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {visibleModules.map((mod) => (
            <Link
              key={mod.id}
              href={mod.href}
              className="group bf-card flex flex-col items-center text-center border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl mb-3 transition-transform group-hover:scale-110"
                style={{
                  backgroundColor: `${mod.resolvedColor}1F`,
                  border: `1px solid ${mod.resolvedColor}33`,
                }}
              >
                <DynamicIcon
                  name={mod.resolvedIcon}
                  color={mod.resolvedColor}
                  className="h-7 w-7"
                />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {mod.name}
              </h2>
              <span className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {mod.badgeLabel}
              </span>
            </Link>
          ))}
        </section>
      )}

      {hiddenCount > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-2">
            <EyeOff className="h-4 w-4" />
            Tienes {hiddenCount}{" "}
            {hiddenCount === 1 ? "módulo oculto" : "módulos ocultos"} en tu
            menú.
          </span>
          <Link
            href="/personalizacion"
            className="font-semibold bf-accent-text hover:underline"
          >
            Mostrar en Personalización
          </Link>
        </div>
      )}
    </div>
  );
}
