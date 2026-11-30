import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  GraduationCap,
  Layers,
  Users,
} from "lucide-react";

export default function CalificacionesModulePage() {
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
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Módulo de Calificaciones
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Preparado para la Fase 2 · Tablas SQL ya diseñadas en{" "}
              <code className="text-xs font-semibold">database/01_schema.sql</code>
            </p>
          </div>
        </div>
      </div>

      <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Flujo que construiremos en este módulo
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <Users className="h-4 w-4 bf-accent-text" />
              1. Escuelas, Grupos y Alumnos
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Soporte para varias escuelas y ciclos (<code>escuelas</code>,{" "}
              <code>ciclos_escolares</code>), grupos por turno (
              <code>grupos</code>) y listas históricas de alumnos (
              <code>alumnos</code> + <code>inscripciones</code>).
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 bf-accent-text" />
              2. Materias regulares y especiales
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Asignación flexible de materias y profesores por grupo (
              <code>materias</code> + <code>grupo_materias</code>).
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <CalendarRange className="h-4 w-4 bf-accent-text" />
              3. Trimestres configurables
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              El maestro establece los periodos por ciclo escolar con orden y
              fechas de inicio y fin (<code>periodos</code>).
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 bf-accent-text" />
              4. Actividades dinámicas y promedios
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Alta libre de actividades por materia y trimestre (
              <code>actividades</code>) con porcentaje, fecha programada y notas
              con estatus en <code>calificaciones_actividades</code>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Cuando quieras iniciar la Fase 2, pídelo y construiremos el CRUD
            completo conectado directo a tu base de datos PostgreSQL{" "}
            <strong>BitaFacil</strong>.
          </span>
        </div>
      </div>
    </div>
  );
}
