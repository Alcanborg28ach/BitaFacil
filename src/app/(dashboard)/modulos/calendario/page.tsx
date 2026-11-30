import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";

export default function CalendarioModulePage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/menu"
          className="inline-flex items-center gap-1.5 text-xs font-semibold bf-accent-text hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al menú de módulos
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
            <CalendarDays className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Calendario Escolar Modificable
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Preparado para la Fase 3 · Integrado con las actividades de
              Calificaciones
            </p>
          </div>
        </div>
      </div>

      <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <CalendarOff className="h-4 w-4 bf-accent-text" />
              Asuetos, días libres y Consejo Técnico
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Marca cualquier fecha en <code>calendar_day_configs</code> como
              día de asueto (<code>holiday</code>), día libre (
              <code>day_off</code>), CTE (<code>cte</code>) o jornada de examen.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <SlidersHorizontal className="h-4 w-4 bf-accent-text" />
              Más o menos actividades por día
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Configura un límite base diario (<code>calendar_settings</code>) y
              sobrescribe días específicos con{" "}
              <code>max_activities_override</code> (por ejemplo, 0 en asuetos o
              5 en semanas de repaso).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 px-4 py-3 text-xs text-sky-800 dark:text-sky-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            El esquema SQL ya incluye las tablas{" "}
            <code>calendar_settings</code> y{" "}
            <code>calendar_day_configs</code> listas para esta fase.
          </span>
        </div>
      </div>
    </div>
  );
}
