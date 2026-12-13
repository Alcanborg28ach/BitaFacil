"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Lock,
  Save,
  Unlock,
} from "lucide-react";
import type { Grupo, Periodo } from "../types";
import {
  getPerformanceLevel,
  getScoreBadgeClass,
  PERFORMANCE_LEVELS,
} from "@/core/grading/levels";

interface TrimesterEvalTabProps {
  grupos: Grupo[];
  periodos: Periodo[];
  onNotify: (msg: string, type?: "success" | "error") => void;
}

interface EvalStudent {
  id_alumno: number;
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string | null;
}

interface EvalRowState {
  conducta: string;
  participacion: string;
  asistencia: string;
  examen: string;
  observaciones: string;
  dirty?: boolean;
}

interface EvalApiResponse {
  periodo: {
    id_periodo: number;
    nombre: string;
    fecha_inicio: string | null;
    fecha_fin: string | null;
  };
  window: {
    hasEndDate: boolean;
    openDate: string | null;
    closeDate: string | null;
    isWithinWindow: boolean;
  };
  alumnos: EvalStudent[];
  evaluaciones: {
    id_alumno: number;
    conducta: number | null;
    participacion: number | null;
    asistencia: number | null;
    examen: number | null;
    trabajos: number | null;
    promedio_general: number | null;
    observaciones: string | null;
  }[];
  trabajosSugeridos: Record<number, number>;
}

const EDITABLE_RUBROS: {
  key: keyof Omit<EvalRowState, "observaciones" | "dirty">;
  label: string;
}[] = [
  { key: "conducta", label: "Conducta" },
  { key: "participacion", label: "Participación" },
  { key: "asistencia", label: "Asistencia" },
  { key: "examen", label: "Examen" },
];

export function TrimesterEvalTab({
  grupos,
  periodos,
  onNotify,
}: TrimesterEvalTabProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<number>(
    grupos[0]?.id_grupo ?? 0
  );
  const [selectedPeriodoId, setSelectedPeriodoId] = useState<number>(0);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<EvalApiResponse | null>(null);
  const [rows, setRows] = useState<Record<number, EvalRowState>>({});
  const [allowOverride, setAllowOverride] = useState(false);

  const activeGroup = useMemo(
    () => grupos.find((g) => g.id_grupo === selectedGroupId),
    [grupos, selectedGroupId]
  );

  const cyclePeriods = useMemo(() => {
    if (!activeGroup) return [];
    return periodos.filter((p) => p.id_ciclo === activeGroup.id_ciclo);
  }, [periodos, activeGroup]);

  useEffect(() => {
    if (
      grupos.length > 0 &&
      !grupos.some((g) => g.id_grupo === selectedGroupId)
    ) {
      setSelectedGroupId(grupos[0].id_grupo);
    }
  }, [grupos, selectedGroupId]);

  useEffect(() => {
    if (
      cyclePeriods.length > 0 &&
      !cyclePeriods.some((p) => p.id_periodo === selectedPeriodoId)
    ) {
      setSelectedPeriodoId(
        cyclePeriods.find((p) => p.activo)?.id_periodo ??
          cyclePeriods[0].id_periodo
      );
    }
  }, [cyclePeriods, selectedPeriodoId]);

  const loadEval = useCallback(async () => {
    if (!selectedGroupId || !selectedPeriodoId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/grades/trimester-eval?groupId=${selectedGroupId}&periodoId=${selectedPeriodoId}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as EvalApiResponse & { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "No se pudo cargar el cierre de trimestre.");
        return;
      }

      setData(json);
      const nextRows: Record<number, EvalRowState> = {};
      for (const al of json.alumnos) {
        const existing = json.evaluaciones.find(
          (e) => e.id_alumno === al.id_alumno
        );
        nextRows[al.id_alumno] = {
          conducta:
            existing?.conducta !== null && existing?.conducta !== undefined
              ? String(existing.conducta)
              : "",
          participacion:
            existing?.participacion !== null &&
            existing?.participacion !== undefined
              ? String(existing.participacion)
              : "",
          asistencia:
            existing?.asistencia !== null && existing?.asistencia !== undefined
              ? String(existing.asistencia)
              : "",
          examen:
            existing?.examen !== null && existing?.examen !== undefined
              ? String(existing.examen)
              : "",
          observaciones: existing?.observaciones ?? "",
          dirty: false,
        };
      }
      setRows(nextRows);
    } catch {
      setErrorMsg("Error de red al cargar el cierre de trimestre.");
    } finally {
      setLoading(false);
    }
  }, [selectedGroupId, selectedPeriodoId]);

  useEffect(() => {
    void loadEval();
  }, [loadEval]);

  const canEdit = Boolean(data?.window.isWithinWindow || allowOverride);

  function updateField(
    idAlumno: number,
    field: keyof Omit<EvalRowState, "dirty">,
    value: string
  ) {
    setRows((prev) => ({
      ...prev,
      [idAlumno]: {
        ...(prev[idAlumno] ?? {
          conducta: "",
          participacion: "",
          asistencia: "",
          examen: "",
          observaciones: "",
        }),
        [field]: value,
        dirty: true,
      },
    }));
  }

  function getAutoTrabajos(idAlumno: number): number | null {
    const val = data?.trabajosSugeridos[idAlumno];
    return val !== undefined && val !== null ? val : null;
  }

  function computeRowAverage(
    idAlumno: number,
    row: EvalRowState | undefined
  ): number | null {
    if (!row) return null;
    const vals = EDITABLE_RUBROS.map((r) => row[r.key].trim())
      .filter((s) => s !== "")
      .map(Number)
      .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 10);

    const trabajosAuto = getAutoTrabajos(idAlumno);
    if (trabajosAuto !== null) {
      vals.push(trabajosAuto);
    }

    if (vals.length === 0) return null;
    return (
      Math.round((vals.reduce((acc, v) => acc + v, 0) / vals.length) * 10) / 10
    );
  }

  const dirtyIds = useMemo(
    () =>
      Object.entries(rows)
        .filter(([, r]) => r.dirty)
        .map(([id]) => Number(id)),
    [rows]
  );

  const handleSaveAll = useCallback(async () => {
    if (!data) return;
    // Si no hubo cambios manuales pero hay alumnos con Trabajos automáticos sin sincronizar, guarda todos
    const idsToSave =
      dirtyIds.length > 0
        ? dirtyIds
        : data.alumnos.map((a) => a.id_alumno);

    if (idsToSave.length === 0) return;
    setSaving(true);
    try {
      const toNum = (s: string) =>
        s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s);
      const entries = idsToSave.map((idAlumno) => {
        const r = rows[idAlumno] ?? {
          conducta: "",
          participacion: "",
          asistencia: "",
          examen: "",
          observaciones: "",
        };
        return {
          id_alumno: idAlumno,
          conducta: toNum(r.conducta),
          participacion: toNum(r.participacion),
          asistencia: toNum(r.asistencia),
          examen: toNum(r.examen),
          trabajos: getAutoTrabajos(idAlumno),
          observaciones: r.observaciones || null,
        };
      });

      const res = await fetch("/api/grades/trimester-eval", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: selectedGroupId,
          id_periodo: selectedPeriodoId,
          allowOverride,
          entries,
        }),
      });
      const json = (await res.json()) as { saved?: number; error?: string };
      if (!res.ok) {
        onNotify(json.error ?? "No se pudo guardar el cierre.", "error");
        return;
      }

      setRows((prev) => {
        const next: Record<number, EvalRowState> = {};
        for (const [k, v] of Object.entries(prev)) {
          next[Number(k)] = { ...v, dirty: false };
        }
        return next;
      });
      onNotify(
        `Cierre de trimestre guardado (${json.saved ?? idsToSave.length} alumnos).`
      );
    } finally {
      setSaving(false);
    }
  }, [
    data,
    dirtyIds,
    rows,
    selectedGroupId,
    selectedPeriodoId,
    allowOverride,
    onNotify,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        if (canEdit) {
          e.preventDefault();
          void handleSaveAll();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEdit, handleSaveAll]);

  if (grupos.length === 0) {
    return (
      <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
        Crea primero un grupo y trimestres para capturar el cierre trimestral.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Selectores */}
      <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Grupo
            </label>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            >
              {grupos.map((g) => (
                <option key={g.id_grupo} value={g.id_grupo}>
                  {g.grado}° {g.seccion} ({g.turno}) · {g.escuela_nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Trimestre
            </label>
            <select
              value={selectedPeriodoId}
              onChange={(e) => setSelectedPeriodoId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            >
              {cyclePeriods.map((p) => (
                <option key={p.id_periodo} value={p.id_periodo}>
                  {p.nombre} {p.fecha_fin ? `(cierra ${p.fecha_fin})` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Aviso de ventana de captura */}
      {data && (
        <div
          className={`bf-card border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            data.window.isWithinWindow
              ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300"
              : "border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/30 text-orange-800 dark:text-orange-300"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {data.window.isWithinWindow ? (
              <CalendarClock className="h-5 w-5 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold">
                {data.window.hasEndDate
                  ? data.window.isWithinWindow
                    ? "Ventana oficial de cierre abierta"
                    : "Fuera de la ventana oficial de captura"
                  : "Este trimestre aún no tiene fecha de fin configurada"}
              </p>
              <p className="opacity-90 mt-0.5">
                {data.window.hasEndDate
                  ? `Ventana de captura habilitada del ${data.window.openDate} al ${data.window.closeDate}.`
                  : "Configura la fecha de término del trimestre en Escuelas y Trimestres para activar el control automático de ventana."}
              </p>
            </div>
          </div>

          {!data.window.isWithinWindow && (
            <button
              type="button"
              onClick={() => setAllowOverride((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-current px-3 py-2 font-semibold shrink-0 hover:opacity-80"
            >
              {allowOverride ? (
                <>
                  <Unlock className="h-3.5 w-3.5" />
                  Captura extemporánea activa
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Habilitar captura fuera de fecha
                </>
              )}
            </button>
          )}
        </div>
      )}

      {errorMsg ? (
        <div className="bf-card border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      ) : loading ? (
        <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          Cargando cierre de trimestre...
        </div>
      ) : data && data.alumnos.length === 0 ? (
        <div className="bf-card border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
          Este grupo no tiene alumnos activos inscritos todavía.
        </div>
      ) : data ? (
        <>
          {/* Leyenda + Guardar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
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
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                · <strong>Trabajos</strong> se calcula automáticamente desde la
                Sábana de Calificaciones.
              </span>
            </div>

            <button
              type="button"
              disabled={!canEdit || saving}
              onClick={handleSaveAll}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                canEdit
                  ? dirtyIds.length > 0
                    ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                    : "bf-accent-bg text-white hover:opacity-95 shadow-sm"
                  : "border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 cursor-not-allowed"
              }`}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : dirtyIds.length > 0 ? (
                <Save className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {dirtyIds.length > 0
                ? `Guardar cierre (${dirtyIds.length})`
                : "Sincronizar y guardar cierre"}
            </button>
          </div>

          {/* Tabla de 4 rubros editables + Trabajos automático + Promedio General */}
          <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                    <th className="px-3 py-3 font-semibold text-slate-500 w-10">
                      #
                    </th>
                    <th className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-200 min-w-[200px]">
                      Alumno (A–Z apellido paterno)
                    </th>
                    {EDITABLE_RUBROS.map((r) => (
                      <th
                        key={r.key}
                        className="px-2.5 py-3 text-center font-bold text-slate-700 dark:text-slate-200 min-w-[96px]"
                      >
                        {r.label}
                        <span className="block text-[10px] font-normal text-slate-400">
                          0 – 10
                        </span>
                      </th>
                    ))}
                    <th className="px-2.5 py-3 text-center font-bold text-slate-900 dark:text-white min-w-[104px] bg-slate-100/60 dark:bg-slate-800/40">
                      Trabajos
                      <span className="block text-[10px] font-semibold bf-accent-text">
                        Auto · Sábana
                      </span>
                    </th>
                    <th className="px-3 py-3 text-center font-bold text-slate-900 dark:text-white min-w-[104px]">
                      Promedio
                    </th>
                    <th className="px-3 py-3 text-center font-bold text-slate-900 dark:text-white min-w-[130px]">
                      Nivel
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.alumnos.map((al, idx) => {
                    const row = rows[al.id_alumno] ?? {
                      conducta: "",
                      participacion: "",
                      asistencia: "",
                      examen: "",
                      observaciones: "",
                    };
                    const trabajosAuto = getAutoTrabajos(al.id_alumno);
                    const avg = computeRowAverage(al.id_alumno, row);
                    const lvl = getPerformanceLevel(avg);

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
                        {EDITABLE_RUBROS.map((r) => (
                          <td key={r.key} className="px-2 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={10}
                              step="0.1"
                              disabled={!canEdit}
                              value={row[r.key]}
                              onChange={(e) =>
                                updateField(al.id_alumno, r.key, e.target.value)
                              }
                              placeholder="—"
                              className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-center text-xs font-semibold outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
                            />
                          </td>
                        ))}
                        <td className="px-2.5 py-2 text-center bg-slate-50/60 dark:bg-slate-800/20">
                          <span
                            className={`inline-block min-w-[44px] rounded-lg px-2.5 py-1 text-xs font-bold ${getScoreBadgeClass(
                              trabajosAuto
                            )}`}
                            title="Calculado automáticamente del promedio en la Sábana de Calificaciones"
                          >
                            {trabajosAuto !== null
                              ? trabajosAuto.toFixed(1)
                              : "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-block min-w-[44px] rounded-lg px-2.5 py-1 text-xs font-bold ${getScoreBadgeClass(
                              avg
                            )}`}
                          >
                            {avg !== null ? avg.toFixed(1) : "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {lvl ? (
                            <span
                              className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-bold ${lvl.badgeClass}`}
                            >
                              {lvl.label}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
