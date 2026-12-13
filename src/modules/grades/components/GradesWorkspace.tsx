"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  School,
  Users,
} from "lucide-react";
import type { GradesBootstrapData } from "../types";
import { GradebookTab } from "./GradebookTab";
import { TrimesterEvalTab } from "./TrimesterEvalTab";
import { GroupsStudentsTab } from "./GroupsStudentsTab";
import { SubjectsTab } from "./SubjectsTab";
import { SchoolsPeriodsTab } from "./SchoolsPeriodsTab";

type ActiveTab =
  | "sabana"
  | "cierre"
  | "grupos"
  | "materias"
  | "configuracion";

const TABS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  {
    id: "sabana",
    label: "Sábana de Calificaciones",
    icon: <FileSpreadsheet className="h-4 w-4" />,
  },
  {
    id: "cierre",
    label: "Cierre de Trimestre",
    icon: <Award className="h-4 w-4" />,
  },
  {
    id: "grupos",
    label: "Grupos y Alumnos",
    icon: <Users className="h-4 w-4" />,
  },
  {
    id: "materias",
    label: "Materias",
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    id: "configuracion",
    label: "Escuelas y Trimestres",
    icon: <School className="h-4 w-4" />,
  },
];

export function GradesWorkspace() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as ActiveTab) || "sabana";

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : "sabana"
  );
  const [data, setData] = useState<GradesBootstrapData>({
    escuelas: [],
    ciclos: [],
    periodos: [],
    grupos: [],
    materias: [],
    asignaciones: [],
  });
  const [loading, setLoading] = useState(true);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((curr) => (curr?.message === message ? null : curr));
      }, 3800);
    },
    []
  );

  const loadBootstrap = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/grades/bootstrap", { cache: "no-store" });
      const json = (await res.json()) as GradesBootstrapData & {
        error?: string;
        code?: string;
      };

      if (res.status === 403 && json.code === "DEMO_MODE") {
        setDemoBlocked(true);
        return;
      }

      if (!res.ok) {
        setLoadError(json.error ?? "No se pudieron cargar los datos.");
        return;
      }

      setDemoBlocked(false);
      setData(json);
    } catch {
      setLoadError("Error de red al conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-semibold bf-accent-text hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al menú de módulos
          </Link>
          <div className="mt-1.5 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Calificaciones
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Gestiona tus escuelas, grupos, alumnos, materias, trimestres y
                actividades evaluables.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Notificación flotante (parte superior derecha) */}
      {toast && (
        <div
          className={`fixed top-20 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.type === "error"
              ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
              : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Aviso si entró en Modo Demo sin cuenta PostgreSQL */}
      {demoBlocked ? (
        <div className="bf-card border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-6 space-y-3">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
            <AlertCircle className="h-5 w-5" />
            Estás en Modo Demo (sin sesión en PostgreSQL)
          </div>
          <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
            Para guardar escuelas, grupos, alumnos y calificaciones reales en tu
            base de datos <strong>BitaFacil</strong>, cierra el Modo Demo y
            regístrate o inicia sesión con tu cuenta docente.
          </p>
          <Link
            href="/registro"
            className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
          >
            Ir a crear cuenta o iniciar sesión
          </Link>
        </div>
      ) : loading ? (
        <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          Cargando módulo de Calificaciones...
        </div>
      ) : loadError ? (
        <div className="bf-card border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-5 text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{loadError}</span>
        </div>
      ) : (
        <>
          {/* Navegación por pestañas */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-sm">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "bf-accent-bg text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Contenido de la pestaña activa */}
          {activeTab === "sabana" && (
            <GradebookTab
              grupos={data.grupos}
              asignaciones={data.asignaciones}
              periodos={data.periodos}
              onGoToTab={(tab) => setActiveTab(tab)}
              onNotify={notify}
            />
          )}

          {activeTab === "cierre" && (
            <TrimesterEvalTab
              grupos={data.grupos}
              periodos={data.periodos}
              onNotify={notify}
            />
          )}

          {activeTab === "grupos" && (
            <GroupsStudentsTab
              escuelas={data.escuelas}
              ciclos={data.ciclos}
              grupos={data.grupos}
              onRefresh={loadBootstrap}
              onNotify={notify}
            />
          )}

          {activeTab === "materias" && (
            <SubjectsTab
              materias={data.materias}
              grupos={data.grupos}
              asignaciones={data.asignaciones}
              onRefresh={loadBootstrap}
              onNotify={notify}
            />
          )}

          {activeTab === "configuracion" && (
            <SchoolsPeriodsTab
              escuelas={data.escuelas}
              ciclos={data.ciclos}
              periodos={data.periodos}
              onRefresh={loadBootstrap}
              onNotify={notify}
            />
          )}
        </>
      )}
    </div>
  );
}
