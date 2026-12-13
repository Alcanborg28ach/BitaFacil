"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Grid2X2,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import {
  getPerformanceLevel,
  getScoreBadgeClass,
  PERFORMANCE_LEVELS,
} from "@/core/grading/levels";

type MomentoKey = "Diagnostico" | "Aplicacion1" | "Aplicacion2";
type SubTab = "captura" | "graficas" | "foda";

const MOMENTOS: { key: MomentoKey; title: string; subtitle: string }[] = [
  {
    key: "Diagnostico",
    title: "Momento Diagnóstico",
    subtitle: "Cómo iniciamos",
  },
  {
    key: "Aplicacion1",
    title: "1ra Aplicación",
    subtitle: "Cómo hemos avanzado",
  },
  {
    key: "Aplicacion2",
    title: "2da Aplicación",
    subtitle: "Cuánto hemos logrado",
  },
];

const ASPECTOS: {
  key: "lectura" | "produccion_textos" | "calculo_mental";
  label: string;
}[] = [
  { key: "lectura", label: "Lectura" },
  { key: "produccion_textos", label: "Producción de textos" },
  { key: "calculo_mental", label: "Cálculo mental" },
];

interface SisatStudent {
  id_alumno: number;
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string | null;
}

interface SisatResultRow {
  id_sisat: number;
  id_alumno: number;
  momento: MomentoKey;
  lectura: number | null;
  produccion_textos: number | null;
  calculo_mental: number | null;
  observaciones: string | null;
}

interface SisatFodaRow {
  momento: MomentoKey;
  fortalezas: string;
  oportunidades: string;
  debilidades: string;
  amenazas: string;
}

interface SisatApiResponse {
  grupos: {
    id_grupo: number;
    id_ciclo: number;
    label: string;
    escuela_nombre: string;
  }[];
  ciclos: { id_ciclo: number; nombre: string; activo: boolean }[];
  selectedGroupId: number | null;
  selectedCicloId: number | null;
  alumnos: SisatStudent[];
  resultados: SisatResultRow[];
  fodas: SisatFodaRow[];
}

interface RowDraft {
  lectura: string;
  produccion_textos: string;
  calculo_mental: string;
  dirty?: boolean;
}

export function SisatWorkspace() {
  const [groupId, setGroupId] = useState<string>("");
  const [cicloId, setCicloId] = useState<string>("");
  const [momento, setMomento] = useState<MomentoKey>("Diagnostico");
  const [subTab, setSubTab] = useState<SubTab>("captura");

  const [data, setData] = useState<SisatApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Borradores de calificaciones del momento activo
  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});
  const [savingScores, setSavingScores] = useState(false);

  // Borrador de FODA del momento activo
  const [foda, setFoda] = useState({
    fortalezas: "",
    oportunidades: "",
    debilidades: "",
    amenazas: "",
  });
  const [savingFoda, setSavingFoda] = useState(false);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((curr) => (curr?.message === message ? null : curr));
      }, 3600);
    },
    []
  );

  const loadSisat = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (groupId) qs.set("groupId", groupId);
      if (cicloId) qs.set("cicloId", cicloId);

      const res = await fetch(`/api/sisat?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as SisatApiResponse & {
        error?: string;
        code?: string;
      };

      if (res.status === 403 && json.code === "DEMO_MODE") {
        setDemoBlocked(true);
        return;
      }

      if (!res.ok) {
        setErrorMsg(json.error ?? "No se pudo cargar el área de SisAT.");
        return;
      }

      setDemoBlocked(false);
      setData(json);
      if (!groupId && json.selectedGroupId) {
        setGroupId(String(json.selectedGroupId));
      }
      if (!cicloId && json.selectedCicloId) {
        setCicloId(String(json.selectedCicloId));
      }
    } catch {
      setErrorMsg("Error de red al cargar SisAT.");
    } finally {
      setLoading(false);
    }
  }, [groupId, cicloId]);

  useEffect(() => {
    void loadSisat();
  }, [loadSisat]);

  // Sincroniza borradores y FODA al cambiar momento o recargar datos
  useEffect(() => {
    if (!data) return;

    const nextDrafts: Record<number, RowDraft> = {};
    for (const al of data.alumnos) {
      const found = data.resultados.find(
        (r) => r.id_alumno === al.id_alumno && r.momento === momento
      );
      nextDrafts[al.id_alumno] = {
        lectura:
          found?.lectura !== null && found?.lectura !== undefined
            ? String(found.lectura)
            : "",
        produccion_textos:
          found?.produccion_textos !== null &&
          found?.produccion_textos !== undefined
            ? String(found.produccion_textos)
            : "",
        calculo_mental:
          found?.calculo_mental !== null && found?.calculo_mental !== undefined
            ? String(found.calculo_mental)
            : "",
        dirty: false,
      };
    }
    setDrafts(nextDrafts);

    const fodaFound = data.fodas.find((f) => f.momento === momento);
    setFoda({
      fortalezas: fodaFound?.fortalezas ?? "",
      oportunidades: fodaFound?.oportunidades ?? "",
      debilidades: fodaFound?.debilidades ?? "",
      amenazas: fodaFound?.amenazas ?? "",
    });
  }, [data, momento]);

  const dirtyIds = useMemo(
    () =>
      Object.entries(drafts)
        .filter(([, d]) => d.dirty)
        .map(([id]) => Number(id)),
    [drafts]
  );

  function updateDraft(
    idAlumno: number,
    aspect: "lectura" | "produccion_textos" | "calculo_mental",
    value: string
  ) {
    setDrafts((prev) => ({
      ...prev,
      [idAlumno]: {
        ...(prev[idAlumno] ?? {
          lectura: "",
          produccion_textos: "",
          calculo_mental: "",
        }),
        [aspect]: value,
        dirty: true,
      },
    }));
  }

  const handleSaveScores = useCallback(async () => {
    if (!data?.selectedGroupId || !data?.selectedCicloId || dirtyIds.length === 0)
      return;

    setSavingScores(true);
    try {
      const toNum = (s: string) =>
        s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s);
      const entries = dirtyIds.map((idAlumno) => ({
        id_alumno: idAlumno,
        lectura: toNum(drafts[idAlumno].lectura),
        produccion_textos: toNum(drafts[idAlumno].produccion_textos),
        calculo_mental: toNum(drafts[idAlumno].calculo_mental),
      }));

      const res = await fetch("/api/sisat", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: data.selectedGroupId,
          id_ciclo: data.selectedCicloId,
          momento,
          entries,
        }),
      });
      const json = (await res.json()) as { saved?: number; error?: string };
      if (!res.ok) {
        notify(json.error ?? "No se pudieron guardar los resultados.", "error");
        return;
      }
      notify(`Resultados SisAT guardados (${json.saved ?? dirtyIds.length} alumnos).`);
      await loadSisat();
    } finally {
      setSavingScores(false);
    }
  }, [data, dirtyIds, drafts, momento, notify, loadSisat]);

  async function handleSaveFoda(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.selectedGroupId || !data?.selectedCicloId) return;
    setSavingFoda(true);
    try {
      const res = await fetch("/api/sisat/foda", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: data.selectedGroupId,
          id_ciclo: data.selectedCicloId,
          momento,
          ...foda,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(json.error ?? "No se pudo guardar el FODA.", "error");
        return;
      }
      notify("Análisis FODA guardado correctamente.");
      await loadSisat();
    } finally {
      setSavingFoda(false);
    }
  }

  // Estadísticas por momento y por aspecto para las gráficas y sugerencia de FODA
  const momentStats = useMemo(() => {
    const computeForMoment = (m: MomentoKey) => {
      const rows = (data?.resultados ?? []).filter((r) => r.momento === m);
      return ASPECTOS.map((asp) => {
        const vals = rows
          .map((r) => r[asp.key])
          .filter((v): v is number => v !== null && v !== undefined);
        const avg =
          vals.length > 0
            ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) /
              10
            : null;
        let esperado = 0;
        let desarrollo = 0;
        let apoyo = 0;
        for (const v of vals) {
          const lvl = getPerformanceLevel(v);
          if (lvl?.key === "esperado") esperado++;
          else if (lvl?.key === "desarrollo") desarrollo++;
          else if (lvl?.key === "apoyo") apoyo++;
        }
        return {
          key: asp.key,
          label: asp.label,
          avg,
          total: vals.length,
          esperado,
          desarrollo,
          apoyo,
        };
      });
    };

    return {
      Diagnostico: computeForMoment("Diagnostico"),
      Aplicacion1: computeForMoment("Aplicacion1"),
      Aplicacion2: computeForMoment("Aplicacion2"),
    };
  }, [data]);

  const activeMomentStats = momentStats[momento];

  function handleSuggestFoda() {
    const valid = activeMomentStats.filter((s) => s.avg !== null);
    if (valid.length === 0) {
      notify(
        "Primero captura resultados en este momento para sugerir un FODA.",
        "error"
      );
      return;
    }

    const sorted = [...valid].sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
    const best = sorted[0];
    const weakest = sorted[sorted.length - 1];
    const totalApoyo = valid.reduce((acc, s) => acc + s.apoyo, 0);
    const totalEsperado = valid.reduce((acc, s) => acc + s.esperado, 0);

    const momentoMeta = MOMENTOS.find((m) => m.key === momento);

    setFoda({
      fortalezas: `• Mejor desempeño en ${best.label} con promedio de ${best.avg?.toFixed(1)} (${best.esperado} alumnos en Nivel esperado).\n• ${totalEsperado} evaluaciones alcanzaron Nivel esperado en ${momentoMeta?.title}.`,
      oportunidades: `• Implementar talleres focalizados de ${weakest.label} con apoyo de padres de familia.\n• Aprovechar alumnos en Nivel esperado para trabajo colaborativo entre pares.`,
      debilidades: `• Área con menor promedio: ${weakest.label} (${weakest.avg?.toFixed(1)}).\n• Se registran ${weakest.apoyo} alumnos en Requiere apoyo en ${weakest.label}.`,
      amenazas: `• Inasistencias o falta de seguimiento en casa que puedan rezagar a los alumnos en Requiere apoyo (${totalApoyo} registros en alerta).`,
    });
    notify("Borrador de FODA sugerido. Puedes editarlo y guardar.");
  }

  return (
    <div className="space-y-6">
      {/* Cabecera */}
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
            <Award className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Área de SisAT
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Lectura, Producción de textos y Cálculo mental por momentos,
              análisis FODA y gráficas de avance.
            </p>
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

      {demoBlocked ? (
        <div className="bf-card border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-6 space-y-3">
          <p className="font-bold text-sm text-amber-800 dark:text-amber-300">
            Inicia sesión con tu cuenta PostgreSQL para usar el área de SisAT
          </p>
          <Link
            href="/login"
            className="inline-flex items-center rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      ) : loading ? (
        <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          Cargando área de SisAT...
        </div>
      ) : errorMsg ? (
        <div className="bf-card border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {errorMsg}
        </div>
      ) : !data || data.grupos.length === 0 ? (
        <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <p className="text-sm font-semibold">
            Primero registra un grupo con alumnos en Calificaciones.
          </p>
          <Link
            href="/modulos/calificaciones?tab=grupos"
            className="inline-flex items-center rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
          >
            Ir a Grupos y Alumnos
          </Link>
        </div>
      ) : (
        <>
          {/* Selectores de Grupo y Ciclo */}
          <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Grupo
                </label>
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
                >
                  {data.grupos.map((g) => (
                    <option key={g.id_grupo} value={String(g.id_grupo)}>
                      {g.label} · {g.escuela_nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Ciclo escolar
                </label>
                <select
                  value={cicloId}
                  onChange={(e) => setCicloId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
                >
                  {data.ciclos.map((c) => (
                    <option key={c.id_ciclo} value={String(c.id_ciclo)}>
                      Ciclo {c.nombre} {c.activo ? "(Activo)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Selector de los 3 Momentos de SisAT */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {MOMENTOS.map((m, idx) => {
              const active = momento === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMomento(m.key)}
                  className={`bf-card border p-4 text-left transition ${
                    active
                      ? "bf-accent-bg border-transparent text-white shadow-md"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      active ? "text-white/80" : "bf-accent-text"
                    }`}
                  >
                    Momento {idx + 1}
                  </span>
                  <p className="text-sm font-bold mt-0.5">{m.title}</p>
                  <p
                    className={`text-xs mt-0.5 ${
                      active
                        ? "text-white/85"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {m.subtitle}
                  </p>
                </button>
              );
            })}
          </section>

          {/* Sub-pestañas: Captura | Gráficas | FODA */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => setSubTab("captura")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                subTab === "captura"
                  ? "bf-accent-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              Captura por Momento
            </button>
            <button
              type="button"
              onClick={() => setSubTab("graficas")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                subTab === "graficas"
                  ? "bf-accent-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Gráficas de Resultados
            </button>
            <button
              type="button"
              onClick={() => setSubTab("foda")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                subTab === "foda"
                  ? "bf-accent-bg text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Grid2X2 className="h-4 w-4" />
              Análisis FODA
            </button>
          </div>

          {/* SUB-TAB 1: Captura */}
          {subTab === "captura" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(["esperado", "desarrollo", "apoyo"] as const).map((k) => {
                    const lvl = PERFORMANCE_LEVELS[k];
                    return (
                      <span
                        key={k}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${lvl.badgeClass}`}
                      >
                        {lvl.rangeLabel}: {lvl.label}
                      </span>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={dirtyIds.length === 0 || savingScores}
                  onClick={handleSaveScores}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    dirtyIds.length > 0
                      ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                      : "border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 cursor-not-allowed"
                  }`}
                >
                  {savingScores ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {dirtyIds.length > 0
                    ? `Guardar SisAT (${dirtyIds.length})`
                    : "Todo guardado"}
                </button>
              </div>

              <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-3 w-10 text-slate-500">#</th>
                        <th className="px-3 py-3 min-w-[200px]">
                          Alumno (A–Z apellido paterno)
                        </th>
                        {ASPECTOS.map((a) => (
                          <th
                            key={a.key}
                            className="px-3 py-3 text-center min-w-[130px]"
                          >
                            {a.label}
                            <span className="block text-[10px] font-normal text-slate-400">
                              0 – 10
                            </span>
                          </th>
                        ))}
                        <th className="px-3 py-3 text-center min-w-[110px]">
                          Promedio
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.alumnos.map((al, idx) => {
                        const row = drafts[al.id_alumno] ?? {
                          lectura: "",
                          produccion_textos: "",
                          calculo_mental: "",
                        };
                        const nums = ASPECTOS.map((a) => row[a.key].trim())
                          .filter((s) => s !== "")
                          .map(Number)
                          .filter((n) => !Number.isNaN(n));
                        const avg =
                          nums.length > 0
                            ? Math.round(
                                (nums.reduce((a, b) => a + b, 0) / nums.length) *
                                  10
                              ) / 10
                            : null;

                        return (
                          <tr
                            key={al.id_alumno}
                            className={
                              row.dirty
                                ? "bg-amber-50/40 dark:bg-amber-950/15"
                                : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                            }
                          >
                            <td className="px-3 py-2.5 font-semibold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                              {al.apellido_paterno} {al.apellido_materno ?? ""},{" "}
                              {al.nombre}
                            </td>
                            {ASPECTOS.map((asp) => {
                              const rawVal = row[asp.key].trim();
                              const numVal =
                                rawVal === "" ? null : Number(rawVal);
                              const lvl = getPerformanceLevel(numVal);

                              return (
                                <td
                                  key={asp.key}
                                  className="px-2.5 py-2 text-center"
                                >
                                  <div className="inline-flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min={0}
                                      max={10}
                                      step="0.1"
                                      value={row[asp.key]}
                                      onChange={(e) =>
                                        updateDraft(
                                          al.id_alumno,
                                          asp.key,
                                          e.target.value
                                        )
                                      }
                                      placeholder="—"
                                      className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-center text-xs font-semibold outline-none focus:ring-2 focus:ring-accent"
                                    />
                                    {lvl && (
                                      <span
                                        className="h-2.5 w-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: lvl.colorHex }}
                                        title={lvl.label}
                                      />
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td className="px-3 py-2 text-center">
                              <span
                                className={`inline-block min-w-[44px] rounded-lg px-2.5 py-1 text-xs font-bold ${getScoreBadgeClass(
                                  avg
                                )}`}
                              >
                                {avg !== null ? avg.toFixed(1) : "—"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 2: Gráficas de Resultados SisAT */}
          {subTab === "graficas" && (
            <div className="space-y-6">
              {/* Tarjetas por aspecto en el momento activo */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeMomentStats.map((st) => {
                  const pEsp =
                    st.total > 0 ? Math.round((st.esperado / st.total) * 100) : 0;
                  const pDes =
                    st.total > 0
                      ? Math.round((st.desarrollo / st.total) * 100)
                      : 0;
                  const pApo =
                    st.total > 0 ? Math.round((st.apoyo / st.total) * 100) : 0;

                  return (
                    <div
                      key={st.key}
                      className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {st.label}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {st.total} alumnos evaluados
                          </p>
                        </div>
                        <span
                          className={`rounded-xl px-2.5 py-1 text-sm font-bold ${getScoreBadgeClass(
                            st.avg
                          )}`}
                        >
                          {st.avg !== null ? st.avg.toFixed(1) : "—"}
                        </span>
                      </div>

                      <div className="h-5 w-full rounded-lg overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                        {st.esperado > 0 && (
                          <div
                            className="bg-emerald-500"
                            style={{ width: `${pEsp}%` }}
                          />
                        )}
                        {st.desarrollo > 0 && (
                          <div
                            className="bg-orange-500"
                            style={{ width: `${pDes}%` }}
                          />
                        )}
                        {st.apoyo > 0 && (
                          <div
                            className="bg-red-500"
                            style={{ width: `${pApo}%` }}
                          />
                        )}
                      </div>

                      <div className="space-y-1.5 text-xs font-semibold">
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>Nivel esperado (10-9)</span>
                          <span>
                            {st.esperado} ({pEsp}%)
                          </span>
                        </div>
                        <div className="flex justify-between text-orange-600 dark:text-orange-400">
                          <span>En desarrollo (8-7)</span>
                          <span>
                            {st.desarrollo} ({pDes}%)
                          </span>
                        </div>
                        <div className="flex justify-between text-red-600 dark:text-red-400">
                          <span>Requiere apoyo (6-5)</span>
                          <span>
                            {st.apoyo} ({pApo}%)
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gráfica comparativa de evolución entre los 3 Momentos */}
              <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Evolución Comparativa por Momento
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Compara cómo iniciamos (Diagnóstico), cómo hemos avanzado
                    (1ra Aplicación) y cuánto hemos logrado (2da Aplicación).
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {ASPECTOS.map((asp) => (
                    <div
                      key={asp.key}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white text-center">
                        {asp.label}
                      </h3>
                      <div className="grid grid-cols-3 gap-3 items-end h-44 pt-3">
                        {MOMENTOS.map((m) => {
                          const stat = momentStats[m.key].find(
                            (x) => x.key === asp.key
                          );
                          const val = stat?.avg ?? 0;
                          const lvl = getPerformanceLevel(stat?.avg);
                          const h =
                            stat?.avg !== null && stat?.avg !== undefined
                              ? Math.max(10, Math.round((val / 10) * 100))
                              : 6;
                          return (
                            <div
                              key={m.key}
                              className="flex flex-col items-center h-full justify-end gap-1.5"
                            >
                              <span className="text-xs font-bold">
                                {stat?.avg !== null && stat?.avg !== undefined
                                  ? stat.avg.toFixed(1)
                                  : "—"}
                              </span>
                              <div className="w-full max-w-[40px] h-28 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-end overflow-hidden">
                                <div
                                  className={`w-full rounded-t-lg transition-all ${
                                    lvl ? lvl.barClass : "bg-slate-300 dark:bg-slate-700"
                                  }`}
                                  style={{ height: `${h}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-semibold text-slate-500 text-center leading-tight">
                                {m.key === "Diagnostico"
                                  ? "Diagnóstico"
                                  : m.key === "Aplicacion1"
                                  ? "1ra Aplic."
                                  : "2da Aplic."}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* SUB-TAB 3: Análisis FODA */}
          {subTab === "foda" && (
            <form onSubmit={handleSaveFoda} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Análisis FODA ·{" "}
                    {MOMENTOS.find((m) => m.key === momento)?.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {MOMENTOS.find((m) => m.key === momento)?.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSuggestFoda}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Sparkles className="h-3.5 w-3.5 bf-accent-text" />
                    Sugerir FODA según resultados
                  </button>
                  <button
                    type="submit"
                    disabled={savingFoda}
                    className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    {savingFoda ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Guardar FODA
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bf-card border-2 border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <label className="block text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    F · Fortalezas
                  </label>
                  <textarea
                    rows={5}
                    value={foda.fortalezas}
                    onChange={(e) =>
                      setFoda((p) => ({ ...p, fortalezas: e.target.value }))
                    }
                    placeholder="Aspectos donde el grupo mostró mayor dominio y avances sólidos..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="bf-card border-2 border-sky-200 dark:border-sky-900/60 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <label className="block text-sm font-bold text-sky-700 dark:text-sky-400">
                    O · Oportunidades
                  </label>
                  <textarea
                    rows={5}
                    value={foda.oportunidades}
                    onChange={(e) =>
                      setFoda((p) => ({ ...p, oportunidades: e.target.value }))
                    }
                    placeholder="Estrategias, recursos didácticos o apoyos que podemos aprovechar..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 text-xs outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="bf-card border-2 border-orange-200 dark:border-orange-900/60 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <label className="block text-sm font-bold text-orange-700 dark:text-orange-400">
                    D · Debilidades
                  </label>
                  <textarea
                    rows={5}
                    value={foda.debilidades}
                    onChange={(e) =>
                      setFoda((p) => ({ ...p, debilidades: e.target.value }))
                    }
                    placeholder="Áreas internas del grupo con menor desempeño o rezago..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 text-xs outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div className="bf-card border-2 border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <label className="block text-sm font-bold text-red-700 dark:text-red-400">
                    A · Amenazas
                  </label>
                  <textarea
                    rows={5}
                    value={foda.amenazas}
                    onChange={(e) =>
                      setFoda((p) => ({ ...p, amenazas: e.target.value }))
                    }
                    placeholder="Factores externos que pueden afectar el avance (inasistencias, poco apoyo en casa)..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 text-xs outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
