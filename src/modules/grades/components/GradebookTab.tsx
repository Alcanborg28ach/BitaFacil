"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Download,
  Edit3,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type {
  Actividad,
  AlumnoInscrito,
  CalificacionNota,
  EstatusNota,
  Grupo,
  GrupoMateria,
  Periodo,
} from "../types";

interface GradebookTabProps {
  grupos: Grupo[];
  asignaciones: GrupoMateria[];
  periodos: Periodo[];
  onGoToTab: (tab: "grupos" | "materias" | "configuracion") => void;
  onNotify: (msg: string, type?: "success" | "error") => void;
}

interface CellState {
  calificacion: string;
  estatus: EstatusNota;
  observaciones: string;
  dirty?: boolean;
}

const STATUS_CYCLE: EstatusNota[] = [
  "Calificada",
  "NoEntrego",
  "Justificada",
  "Pendiente",
];

function getStatusBadge(estatus: EstatusNota): {
  short: string;
  label: string;
  className: string;
} {
  switch (estatus) {
    case "Calificada":
      return {
        short: "Cal",
        label: "Calificada",
        className:
          "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "NoEntrego":
      return {
        short: "N/E",
        label: "No entregó (cuenta como 0)",
        className:
          "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
      };
    case "Justificada":
      return {
        short: "Jus",
        label: "Justificada (no afecta promedio)",
        className:
          "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
      };
    default:
      return {
        short: "Pen",
        label: "Pendiente",
        className:
          "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      };
  }
}

export function GradebookTab({
  grupos,
  asignaciones,
  periodos,
  onGoToTab,
  onNotify,
}: GradebookTabProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<number>(
    grupos[0]?.id_grupo ?? 0
  );
  const [selectedAsignacionId, setSelectedAsignacionId] = useState<number>(0);
  const [selectedPeriodoId, setSelectedPeriodoId] = useState<number>(0);

  const [alumnos, setAlumnos] = useState<AlumnoInscrito[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [cells, setCells] = useState<Record<string, CellState>>({});
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [savingScores, setSavingScores] = useState(false);

  // Panel de crear/editar actividad
  const [showActForm, setShowActForm] = useState(false);
  const [editingActId, setEditingActId] = useState<number | null>(null);
  const [actNombre, setActNombre] = useState("");
  const [actDescripcion, setActDescripcion] = useState("");
  const [actPorcentaje, setActPorcentaje] = useState("100");
  const [actFechaProg, setActFechaProg] = useState("");
  const [actFechaEntrega, setActFechaEntrega] = useState("");
  const [actCalifMax, setActCalifMax] = useState("10");
  const [savingAct, setSavingAct] = useState(false);

  // Sincroniza selección inicial de grupo
  useEffect(() => {
    if (
      grupos.length > 0 &&
      !grupos.some((g) => g.id_grupo === selectedGroupId)
    ) {
      setSelectedGroupId(grupos[0].id_grupo);
    }
  }, [grupos, selectedGroupId]);

  const activeGroup = useMemo(
    () => grupos.find((g) => g.id_grupo === selectedGroupId),
    [grupos, selectedGroupId]
  );

  const groupAssignments = useMemo(
    () => asignaciones.filter((a) => a.id_grupo === selectedGroupId),
    [asignaciones, selectedGroupId]
  );

  const cyclePeriods = useMemo(() => {
    if (!activeGroup) return [];
    return periodos.filter((p) => p.id_ciclo === activeGroup.id_ciclo);
  }, [periodos, activeGroup]);

  useEffect(() => {
    if (
      groupAssignments.length > 0 &&
      !groupAssignments.some((a) => a.id_asignacion === selectedAsignacionId)
    ) {
      setSelectedAsignacionId(groupAssignments[0].id_asignacion);
    } else if (groupAssignments.length === 0) {
      setSelectedAsignacionId(0);
    }
  }, [groupAssignments, selectedAsignacionId]);

  useEffect(() => {
    if (
      cyclePeriods.length > 0 &&
      !cyclePeriods.some((p) => p.id_periodo === selectedPeriodoId)
    ) {
      setSelectedPeriodoId(
        cyclePeriods.find((p) => p.activo)?.id_periodo ??
          cyclePeriods[0].id_periodo
      );
    } else if (cyclePeriods.length === 0) {
      setSelectedPeriodoId(0);
    }
  }, [cyclePeriods, selectedPeriodoId]);

  const loadMatrix = useCallback(async () => {
    if (!selectedGroupId || !selectedAsignacionId || !selectedPeriodoId) {
      setAlumnos([]);
      setActividades([]);
      setCells({});
      return;
    }

    setLoadingMatrix(true);
    try {
      const res = await fetch(
        `/api/grades/scores?groupId=${selectedGroupId}&asignacionId=${selectedAsignacionId}&periodoId=${selectedPeriodoId}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        alumnos: AlumnoInscrito[];
        actividades: Actividad[];
        notas: CalificacionNota[];
      };

      setAlumnos(data.alumnos);
      setActividades(data.actividades);

      const map: Record<string, CellState> = {};
      for (const n of data.notas) {
        const key = `${n.id_alumno}-${n.id_actividad}`;
        map[key] = {
          calificacion:
            n.calificacion !== null && n.calificacion !== undefined
              ? String(n.calificacion)
              : "",
          estatus: n.estatus,
          observaciones: n.observaciones ?? "",
          dirty: false,
        };
      }
      setCells(map);
    } finally {
      setLoadingMatrix(false);
    }
  }, [selectedGroupId, selectedAsignacionId, selectedPeriodoId]);

  useEffect(() => {
    void loadMatrix();
  }, [loadMatrix]);

  const dirtyEntries = useMemo(() => {
    const list: {
      id_actividad: number;
      id_alumno: number;
      calificacion: number | null;
      estatus: EstatusNota;
      observaciones: string | null;
    }[] = [];

    for (const [key, cell] of Object.entries(cells)) {
      if (!cell.dirty) continue;
      const [alId, actId] = key.split("-").map(Number);
      const parsed =
        cell.calificacion.trim() === "" ? null : Number(cell.calificacion);
      list.push({
        id_alumno: alId,
        id_actividad: actId,
        calificacion:
          parsed !== null && !Number.isNaN(parsed) ? parsed : null,
        estatus: cell.estatus,
        observaciones: cell.observaciones || null,
      });
    }
    return list;
  }, [cells]);

  function updateCellScore(
    idAlumno: number,
    idActividad: number,
    value: string
  ) {
    const key = `${idAlumno}-${idActividad}`;
    setCells((prev) => {
      const curr = prev[key] ?? {
        calificacion: "",
        estatus: "Pendiente" as EstatusNota,
        observaciones: "",
      };
      const nextStatus: EstatusNota =
        value.trim() === "" ? "Pendiente" : "Calificada";
      return {
        ...prev,
        [key]: {
          ...curr,
          calificacion: value,
          estatus: nextStatus,
          dirty: true,
        },
      };
    });
  }

  function cycleCellStatus(idAlumno: number, idActividad: number) {
    const key = `${idAlumno}-${idActividad}`;
    setCells((prev) => {
      const curr = prev[key] ?? {
        calificacion: "",
        estatus: "Pendiente" as EstatusNota,
        observaciones: "",
      };
      const idx = STATUS_CYCLE.indexOf(curr.estatus);
      const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
      return {
        ...prev,
        [key]: {
          ...curr,
          estatus: nextStatus,
          calificacion:
            nextStatus === "NoEntrego"
              ? "0"
              : nextStatus === "Justificada" || nextStatus === "Pendiente"
              ? ""
              : curr.calificacion,
          dirty: true,
        },
      };
    });
  }

  const handleSaveScores = useCallback(async () => {
    if (dirtyEntries.length === 0) return;
    setSavingScores(true);
    try {
      const res = await fetch("/api/grades/scores", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: dirtyEntries }),
      });
      const data = (await res.json()) as { saved?: number; error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "Error al guardar calificaciones.", "error");
        return;
      }
      setCells((prev) => {
        const next: Record<string, CellState> = {};
        for (const [k, v] of Object.entries(prev)) {
          next[k] = { ...v, dirty: false };
        }
        return next;
      });
      onNotify(`${data.saved ?? dirtyEntries.length} calificaciones guardadas.`);
    } finally {
      setSavingScores(false);
    }
  }, [dirtyEntries, onNotify]);

  // Atajo Ctrl + S para guardar sábana
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        if (dirtyEntries.length > 0) {
          e.preventDefault();
          void handleSaveScores();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dirtyEntries.length, handleSaveScores]);

  function openNewActivity() {
    setEditingActId(null);
    setActNombre("");
    setActDescripcion("");
    setActPorcentaje("100");
    setActFechaProg(new Date().toISOString().slice(0, 10));
    setActFechaEntrega("");
    setActCalifMax("10");
    setShowActForm(true);
  }

  function openEditActivity(act: Actividad) {
    setEditingActId(act.id_actividad);
    setActNombre(act.nombre);
    setActDescripcion(act.descripcion ?? "");
    setActPorcentaje(String(act.porcentaje));
    setActFechaProg(act.fecha_programada ?? "");
    setActFechaEntrega(act.fecha_entrega ?? "");
    setActCalifMax(String(act.calificacion_maxima));
    setShowActForm(true);
  }

  async function handleSaveActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAsignacionId || !selectedPeriodoId) return;
    setSavingAct(true);
    try {
      const method = editingActId ? "PUT" : "POST";
      const payload = {
        id_actividad: editingActId ?? undefined,
        id_asignacion: selectedAsignacionId,
        id_periodo: selectedPeriodoId,
        nombre: actNombre,
        descripcion: actDescripcion,
        porcentaje: Number(actPorcentaje || 100),
        fecha_programada: actFechaProg || null,
        fecha_entrega: actFechaEntrega || null,
        calificacion_maxima: Number(actCalifMax || 10),
      };

      const res = await fetch("/api/grades/activities", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo guardar la actividad.", "error");
        return;
      }
      setShowActForm(false);
      onNotify(
        editingActId
          ? "Actividad actualizada."
          : "Actividad agregada al trimestre."
      );
      await loadMatrix();
    } finally {
      setSavingAct(false);
    }
  }

  async function handleDeleteActivity(act: Actividad) {
    if (
      !confirm(
        `¿Eliminar "${act.nombre}" y todas sus calificaciones registradas?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/grades/activities?id=${act.id_actividad}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo eliminar la actividad.", "error");
      return;
    }
    onNotify("Actividad eliminada.");
    await loadMatrix();
  }

  // Cálculo de promedio ponderado (normalizado a escala 10) por alumno
  const computeStudentAverage = useCallback(
    (idAlumno: number): number | null => {
      let weightedSum = 0;
      let totalWeight = 0;

      for (const act of actividades) {
        const key = `${idAlumno}-${act.id_actividad}`;
        const cell = cells[key];
        if (!cell) continue;

        if (cell.estatus === "Justificada" || cell.estatus === "Pendiente") {
          continue;
        }

        const rawScore =
          cell.estatus === "NoEntrego"
            ? 0
            : cell.calificacion.trim() === ""
            ? null
            : Number(cell.calificacion);

        if (rawScore === null || Number.isNaN(rawScore)) continue;

        const normalizedTo10 = (rawScore / (act.calificacion_maxima || 10)) * 10;
        const weight = act.porcentaje || 100;
        weightedSum += normalizedTo10 * weight;
        totalWeight += weight;
      }

      if (totalWeight === 0) return null;
      return Math.round((weightedSum / totalWeight) * 10) / 10;
    },
    [actividades, cells]
  );

  // KPIs generales del grupo
  const groupStats = useMemo(() => {
    const averages = alumnos
      .map((a) => computeStudentAverage(a.id_alumno))
      .filter((v): v is number => v !== null);

    const groupAvg =
      averages.length > 0
        ? Math.round(
            (averages.reduce((acc, v) => acc + v, 0) / averages.length) * 10
          ) / 10
        : null;

    const totalPossible = alumnos.length * actividades.length;
    let evaluated = 0;
    for (const al of alumnos) {
      for (const act of actividades) {
        const c = cells[`${al.id_alumno}-${act.id_actividad}`];
        if (c && c.estatus !== "Pendiente") evaluated++;
      }
    }
    const progress =
      totalPossible > 0 ? Math.round((evaluated / totalPossible) * 100) : 0;

    return { groupAvg, progress };
  }, [alumnos, actividades, cells, computeStudentAverage]);

  function handleExportCsv() {
    if (!activeGroup) return;
    const headers = [
      "Lista",
      "Alumno",
      ...actividades.map((a) => `${a.nombre} (Max ${a.calificacion_maxima})`),
      "Promedio (Base 10)",
    ];
    const rows = alumnos.map((al, idx) => {
      const fullName = `${al.apellido_paterno} ${al.apellido_materno ?? ""} ${al.nombre}`.trim();
      const scores = actividades.map((act) => {
        const cell = cells[`${al.id_alumno}-${act.id_actividad}`];
        if (!cell) return "";
        if (cell.estatus === "Justificada") return "Justificada";
        if (cell.estatus === "NoEntrego") return "0 (N/E)";
        return cell.calificacion;
      });
      const avg = computeStudentAverage(al.id_alumno);
      return [
        String(al.numero_lista ?? idx + 1),
        `"${fullName}"`,
        ...scores,
        avg !== null ? avg.toFixed(1) : "",
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const materiaName =
      groupAssignments.find((a) => a.id_asignacion === selectedAsignacionId)
        ?.materia_nombre ?? "materia";
    const periodoName =
      cyclePeriods.find((p) => p.id_periodo === selectedPeriodoId)?.nombre ??
      "trimestre";
    link.href = url;
    link.download = `BitaFacil_${activeGroup.grado}${activeGroup.seccion}_${materiaName}_${periodoName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // Guía rápida si falta configuración inicial
  if (grupos.length === 0) {
    return (
      <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Configura tu primer grupo para comenzar a calificar
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
          Sigue estos 3 pasos rápidos: 1) Crea tu escuela y ciclo con trimestres,
          2) Crea un grupo con tus alumnos, 3) Asigna materias al grupo.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onGoToTab("configuracion")}
            className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2.5 text-xs font-semibold text-white"
          >
            1. Escuelas y Trimestres
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onGoToTab("grupos")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold"
          >
            2. Grupos y Alumnos
          </button>
          <button
            type="button"
            onClick={() => onGoToTab("materias")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold"
          >
            3. Materias
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Barra de selectores: Grupo -> Materia -> Trimestre */}
      <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Grupo
            </label>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-accent"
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
              Materia
            </label>
            {groupAssignments.length === 0 ? (
              <button
                type="button"
                onClick={() => onGoToTab("materias")}
                className="w-full rounded-xl border border-dashed border-amber-400 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 text-left"
              >
                + Asignar materias a este grupo
              </button>
            ) : (
              <select
                value={selectedAsignacionId}
                onChange={(e) => setSelectedAsignacionId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-accent"
              >
                {groupAssignments.map((a) => (
                  <option key={a.id_asignacion} value={a.id_asignacion}>
                    {a.materia_nombre} ({a.materia_tipo})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Trimestre / Periodo
            </label>
            {cyclePeriods.length === 0 ? (
              <button
                type="button"
                onClick={() => onGoToTab("configuracion")}
                className="w-full rounded-xl border border-dashed border-amber-400 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 text-left"
              >
                + Crear trimestres para este ciclo
              </button>
            ) : (
              <select
                value={selectedPeriodoId}
                onChange={(e) => setSelectedPeriodoId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-accent"
              >
                {cyclePeriods.map((p) => (
                  <option key={p.id_periodo} value={p.id_periodo}>
                    {p.nombre} {p.activo ? "· En curso" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </section>

      {/* KPIs + Acciones principales */}
      {selectedAsignacionId > 0 && selectedPeriodoId > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Alumnos activos
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {alumnos.length}
              </p>
            </div>
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Actividades
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {actividades.length}
              </p>
            </div>
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Promedio del grupo
              </p>
              <p className="text-2xl font-bold bf-accent-text mt-1">
                {groupStats.groupAvg !== null
                  ? groupStats.groupAvg.toFixed(1)
                  : "—"}
              </p>
            </div>
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Avance evaluado
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {groupStats.progress}%
              </p>
            </div>
          </div>

          {/* Barra de acciones */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openNewActivity}
                className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
              >
                <Plus className="h-4 w-4" />
                Nueva actividad
              </button>

              {alumnos.length > 0 && actividades.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar CSV
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveScores}
              disabled={dirtyEntries.length === 0 || savingScores}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                dirtyEntries.length > 0
                  ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                  : "border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 cursor-not-allowed"
              }`}
            >
              {savingScores ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {dirtyEntries.length > 0
                ? `Guardar cambios (${dirtyEntries.length})`
                : "Todo guardado"}
            </button>
          </div>

          {/* Formulario desplegable de actividad */}
          {showActForm && (
            <form
              onSubmit={handleSaveActivity}
              className="bf-card border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-md space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingActId
                    ? "Editar actividad"
                    : "Nueva actividad del trimestre"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowActForm(false)}
                  className="rounded-lg p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Nombre de la actividad
                  </label>
                  <input
                    type="text"
                    required
                    value={actNombre}
                    onChange={(e) => setActNombre(e.target.value)}
                    placeholder="Ej. Ejercicios de fracciones, Examen parcial..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Peso / Porcentaje (1–100)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.5"
                    required
                    value={actPorcentaje}
                    onChange={(e) => setActPorcentaje(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Calificación máxima
                  </label>
                  <select
                    value={actCalifMax}
                    onChange={(e) => setActCalifMax(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="10">10 puntos (0–10)</option>
                    <option value="100">100 puntos (0–100)</option>
                    <option value="5">5 puntos (0–5)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Fecha en calendario
                  </label>
                  <input
                    type="date"
                    value={actFechaProg}
                    onChange={(e) => setActFechaProg(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Fecha límite entrega
                  </label>
                  <input
                    type="date"
                    value={actFechaEntrega}
                    onChange={(e) => setActFechaEntrega(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Descripción (opcional)
                  </label>
                  <input
                    type="text"
                    value={actDescripcion}
                    onChange={(e) => setActDescripcion(e.target.value)}
                    placeholder="Notas breves..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowActForm(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAct}
                  className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {savingAct && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingActId ? "Guardar cambios" : "Crear actividad"}
                </button>
              </div>
            </form>
          )}

          {/* Sábana de calificaciones */}
          {loadingMatrix ? (
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              Cargando sábana de calificaciones...
            </div>
          ) : alumnos.length === 0 ? (
            <div className="bf-card border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Este grupo todavía no tiene alumnos activos
              </p>
              <button
                type="button"
                onClick={() => onGoToTab("grupos")}
                className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
              >
                Ir a inscribir alumnos
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : actividades.length === 0 ? (
            <div className="bf-card border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Aún no hay actividades en este trimestre para esta materia
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Puedes crear tantas actividades como necesites (tareas,
                proyectos, exámenes, participaciones).
              </p>
              <button
                type="button"
                onClick={openNewActivity}
                className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Agregar primera actividad
              </button>
            </div>
          ) : (
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                      <th className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-950 px-3 py-3 font-semibold text-slate-500 w-10">
                        #
                      </th>
                      <th className="sticky left-10 z-10 bg-slate-50 dark:bg-slate-950 px-3 py-3 font-semibold text-slate-700 dark:text-slate-200 min-w-[200px] border-r border-slate-200 dark:border-slate-800">
                        Alumno
                      </th>
                      {actividades.map((act) => (
                        <th
                          key={act.id_actividad}
                          className="px-3 py-2.5 min-w-[138px] border-r border-slate-100 dark:border-slate-800/80 align-top"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className="font-bold text-slate-900 dark:text-white line-clamp-2"
                              title={act.descripcion ?? act.nombre}
                            >
                              {act.nombre}
                            </span>
                            <div className="flex items-center shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditActivity(act)}
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                title="Editar actividad"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteActivity(act)}
                                className="p-1 text-slate-400 hover:text-red-600"
                                title="Eliminar actividad"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            <span>Peso: {act.porcentaje}</span>
                            <span>· Max: {act.calificacion_maxima}</span>
                            {act.fecha_programada && (
                              <span className="inline-flex items-center gap-0.5">
                                <Calendar className="h-2.5 w-2.5" />
                                {act.fecha_programada.slice(5)}
                              </span>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="sticky right-0 z-10 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-center font-bold text-slate-900 dark:text-white min-w-[96px] border-l border-slate-200 dark:border-slate-800">
                        Promedio
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {alumnos.map((al, idx) => {
                      const avg = computeStudentAverage(al.id_alumno);
                      const avgColor =
                        avg === null
                          ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          : avg >= 8
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : avg >= 6
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                          : "bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300";

                      return (
                        <tr
                          key={al.id_alumno}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                        >
                          <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3 py-2.5 font-semibold text-slate-400">
                            {al.numero_lista ?? idx + 1}
                          </td>
                          <td className="sticky left-10 z-10 bg-white dark:bg-slate-900 px-3 py-2.5 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                            {al.apellido_paterno} {al.apellido_materno ?? ""},{" "}
                            {al.nombre}
                          </td>

                          {actividades.map((act) => {
                            const key = `${al.id_alumno}-${act.id_actividad}`;
                            const cell: CellState = cells[key] ?? {
                              calificacion: "",
                              estatus: "Pendiente",
                              observaciones: "",
                            };
                            const badge = getStatusBadge(cell.estatus);

                            return (
                              <td
                                key={act.id_actividad}
                                className={`px-2.5 py-2 border-r border-slate-100 dark:border-slate-800/70 ${
                                  cell.dirty
                                    ? "bg-amber-50/60 dark:bg-amber-950/20"
                                    : ""
                                }`}
                              >
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    max={act.calificacion_maxima}
                                    step="0.1"
                                    disabled={cell.estatus === "Justificada"}
                                    value={cell.calificacion}
                                    onChange={(e) =>
                                      updateCellScore(
                                        al.id_alumno,
                                        act.id_actividad,
                                        e.target.value
                                      )
                                    }
                                    placeholder="—"
                                    className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-center text-xs font-semibold outline-none focus:ring-2 focus:ring-accent disabled:opacity-40"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      cycleCellStatus(
                                        al.id_alumno,
                                        act.id_actividad
                                      )
                                    }
                                    title={`${badge.label} (clic para cambiar)`}
                                    className={`rounded-md px-1.5 py-1 text-[10px] font-bold transition hover:opacity-80 ${badge.className}`}
                                  >
                                    {badge.short}
                                  </button>
                                </div>
                              </td>
                            );
                          })}

                          <td className="sticky right-0 z-10 bg-white dark:bg-slate-900 px-3 py-2 text-center border-l border-slate-200 dark:border-slate-800">
                            <span
                              className={`inline-block min-w-[44px] rounded-lg px-2 py-1 text-xs font-bold ${avgColor}`}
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

              <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Haz clic en el botón de estatus junto a cada nota para alternar:{" "}
                  <strong>Cal</strong> (Calificada) · <strong>N/E</strong> (No entregó = 0) ·{" "}
                  <strong>Jus</strong> (Justificada, exenta) · <strong>Pen</strong> (Pendiente).
                </span>
                <span>Atajo rápido: Ctrl + S para guardar.</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
