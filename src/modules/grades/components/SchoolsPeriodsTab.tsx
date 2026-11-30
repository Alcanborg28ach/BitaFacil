"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarRange,
  CheckCircle2,
  Plus,
  Save,
  School,
  Trash2,
} from "lucide-react";
import type { CicloEscolar, Escuela, Periodo } from "../types";

interface SchoolsPeriodsTabProps {
  escuelas: Escuela[];
  ciclos: CicloEscolar[];
  periodos: Periodo[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function SchoolsPeriodsTab({
  escuelas,
  ciclos,
  periodos,
  onRefresh,
  onNotify,
}: SchoolsPeriodsTabProps) {
  // Form Escuela
  const [escNombre, setEscNombre] = useState("");
  const [escClave, setEscClave] = useState("");
  const [escDireccion, setEscDireccion] = useState("");
  const [savingEscuela, setSavingEscuela] = useState(false);

  // Form Ciclo
  const [cicloNombre, setCicloNombre] = useState("2026-2027");
  const [cicloInicio, setCicloInicio] = useState("2026-08-24");
  const [cicloFin, setCicloFin] = useState("2027-07-09");
  const [genTrimestres, setGenTrimestres] = useState(true);
  const [savingCiclo, setSavingCiclo] = useState(false);

  // Ciclo seleccionado para gestionar sus trimestres
  const [selectedCicloId, setSelectedCicloId] = useState<number>(
    ciclos.find((c) => c.activo)?.id_ciclo ?? ciclos[0]?.id_ciclo ?? 0
  );

  // Form nuevo periodo
  const [perNombre, setPerNombre] = useState("");
  const [perOrden, setPerOrden] = useState(1);
  const [perInicio, setPerInicio] = useState("");
  const [perFin, setPerFin] = useState("");
  const [savingPeriodo, setSavingPeriodo] = useState(false);

  // Edición en línea de fechas de periodos
  const [periodEdits, setPeriodEdits] = useState<
    Record<number, { nombre: string; fecha_inicio: string; fecha_fin: string; orden: number }>
  >({});

  useEffect(() => {
    if (!selectedCicloId && ciclos.length > 0) {
      setSelectedCicloId(
        ciclos.find((c) => c.activo)?.id_ciclo ?? ciclos[0].id_ciclo
      );
    }
  }, [ciclos, selectedCicloId]);

  const cyclePeriods = periodos.filter((p) => p.id_ciclo === selectedCicloId);

  useEffect(() => {
    const nextEdits: Record<
      number,
      { nombre: string; fecha_inicio: string; fecha_fin: string; orden: number }
    > = {};
    for (const p of periodos) {
      nextEdits[p.id_periodo] = {
        nombre: p.nombre,
        fecha_inicio: p.fecha_inicio ?? "",
        fecha_fin: p.fecha_fin ?? "",
        orden: p.orden,
      };
    }
    setPeriodEdits(nextEdits);
  }, [periodos]);

  async function handleCreateEscuela(e: React.FormEvent) {
    e.preventDefault();
    setSavingEscuela(true);
    try {
      const res = await fetch("/api/grades/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: escNombre,
          clave_trabajo: escClave,
          direccion: escDireccion,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo crear la escuela.", "error");
        return;
      }
      setEscNombre("");
      setEscClave("");
      setEscDireccion("");
      onNotify("Escuela registrada correctamente.");
      await onRefresh();
    } finally {
      setSavingEscuela(false);
    }
  }

  async function handleDeleteEscuela(id: number) {
    if (!confirm("¿Eliminar esta escuela? Solo se permite si no tiene grupos.")) return;
    const res = await fetch(`/api/grades/schools?id=${id}`, { method: "DELETE" });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo eliminar.", "error");
      return;
    }
    onNotify("Escuela eliminada.");
    await onRefresh();
  }

  async function handleCreateCiclo(e: React.FormEvent) {
    e.preventDefault();
    setSavingCiclo(true);
    try {
      const res = await fetch("/api/grades/cycles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: cicloNombre,
          fecha_inicio: cicloInicio,
          fecha_fin: cicloFin,
          activo: true,
          generar_trimestres: genTrimestres,
        }),
      });
      const data = (await res.json()) as {
        ciclo?: CicloEscolar;
        error?: string;
      };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo crear el ciclo.", "error");
        return;
      }
      if (data.ciclo) {
        setSelectedCicloId(data.ciclo.id_ciclo);
      }
      onNotify(
        genTrimestres
          ? "Ciclo escolar y 3 trimestres creados correctamente."
          : "Ciclo escolar creado correctamente."
      );
      await onRefresh();
    } finally {
      setSavingCiclo(false);
    }
  }

  async function handleActivateCiclo(idCiclo: number) {
    const res = await fetch("/api/grades/cycles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_ciclo: idCiclo, activo: true }),
    });
    if (res.ok) {
      setSelectedCicloId(idCiclo);
      onNotify("Ciclo escolar activado.");
      await onRefresh();
    }
  }

  async function handleCreatePeriodo(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCicloId) return;
    setSavingPeriodo(true);
    try {
      const res = await fetch("/api/grades/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_ciclo: selectedCicloId,
          nombre: perNombre,
          orden: perOrden,
          fecha_inicio: perInicio || null,
          fecha_fin: perFin || null,
          activo: cyclePeriods.length === 0,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo crear el trimestre.", "error");
        return;
      }
      setPerNombre("");
      setPerOrden(cyclePeriods.length + 2);
      setPerInicio("");
      setPerFin("");
      onNotify("Trimestre agregado.");
      await onRefresh();
    } finally {
      setSavingPeriodo(false);
    }
  }

  async function handleSavePeriodo(idPeriodo: number, makeActive?: boolean) {
    const edit = periodEdits[idPeriodo];
    if (!edit) return;
    const res = await fetch("/api/grades/periods", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_periodo: idPeriodo,
        nombre: edit.nombre,
        orden: edit.orden,
        fecha_inicio: edit.fecha_inicio || null,
        fecha_fin: edit.fecha_fin || null,
        activo: makeActive,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo guardar el trimestre.", "error");
      return;
    }
    onNotify(makeActive ? "Trimestre marcado como activo." : "Trimestre actualizado.");
    await onRefresh();
  }

  async function handleDeletePeriodo(idPeriodo: number) {
    if (!confirm("¿Eliminar este trimestre?")) return;
    const res = await fetch(`/api/grades/periods?id=${idPeriodo}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo eliminar el trimestre.", "error");
      return;
    }
    onNotify("Trimestre eliminado.");
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Escuelas */}
        <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
              <School className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Mis Escuelas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registra una o varias escuelas donde impartes clase.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateEscuela} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={escNombre}
                onChange={(e) => setEscNombre(e.target.value)}
                placeholder="Nombre de la escuela"
                className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
              <input
                type="text"
                required
                value={escClave}
                onChange={(e) => setEscClave(e.target.value)}
                placeholder="CCT / Clave"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={escDireccion}
                onChange={(e) => setEscDireccion(e.target.value)}
                placeholder="Dirección (opcional)"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="submit"
                disabled={savingEscuela}
                className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {escuelas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                Aún no tienes escuelas registradas.
              </p>
            ) : (
              escuelas.map((esc) => (
                <div
                  key={esc.id_escuela}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {esc.nombre}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Clave: {esc.clave_trabajo}
                      {esc.direccion ? ` · ${esc.direccion}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEscuela(esc.id_escuela)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    title="Eliminar escuela"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Ciclos Escolares */}
        <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
              <CalendarRange className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Ciclos Escolares
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Define tu ciclo escolar y genera sus 3 trimestres al instante.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateCiclo} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={cicloNombre}
                onChange={(e) => setCicloNombre(e.target.value)}
                placeholder="Ej. 2026-2027"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
              <input
                type="date"
                required
                value={cicloInicio}
                onChange={(e) => setCicloInicio(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
              <input
                type="date"
                required
                value={cicloFin}
                onChange={(e) => setCicloFin(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={genTrimestres}
                  onChange={(e) => setGenTrimestres(e.target.checked)}
                  className="rounded"
                />
                Generar automáticamente Trimestre 1, 2 y 3
              </label>

              <button
                type="submit"
                disabled={savingCiclo}
                className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                Crear ciclo
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {ciclos.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                Crea tu primer ciclo escolar para configurar tus trimestres.
              </p>
            ) : (
              ciclos.map((ciclo) => (
                <div
                  key={ciclo.id_ciclo}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
                    selectedCicloId === ciclo.id_ciclo
                      ? "bf-accent-soft-bg border-current bf-accent-text"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                  onClick={() => setSelectedCicloId(ciclo.id_ciclo)}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Ciclo {ciclo.nombre}
                      </span>
                      {ciclo.activo && (
                        <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Activo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {ciclo.fecha_inicio} → {ciclo.fecha_fin}
                    </p>
                  </div>
                  {!ciclo.activo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleActivateCiclo(ciclo.id_ciclo);
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Activar
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Periodos / Trimestres del ciclo seleccionado */}
      <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Trimestres / Periodos de Evaluación
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Establece las fechas exactas de cada trimestre y cuál es el periodo
              en curso.
            </p>
          </div>
          {ciclos.length > 0 && (
            <select
              value={selectedCicloId}
              onChange={(e) => setSelectedCicloId(Number(e.target.value))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-accent"
            >
              {ciclos.map((c) => (
                <option key={c.id_ciclo} value={c.id_ciclo}>
                  Ciclo {c.nombre} {c.activo ? "(Activo)" : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        {selectedCicloId ? (
          <>
            <div className="space-y-2.5">
              {cyclePeriods.map((p) => {
                const edit = periodEdits[p.id_periodo] ?? {
                  nombre: p.nombre,
                  fecha_inicio: p.fecha_inicio ?? "",
                  fecha_fin: p.fecha_fin ?? "",
                  orden: p.orden,
                };
                return (
                  <div
                    key={p.id_periodo}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                  >
                    <input
                      type="number"
                      min={1}
                      value={edit.orden}
                      onChange={(e) =>
                        setPeriodEdits((prev) => ({
                          ...prev,
                          [p.id_periodo]: { ...edit, orden: Number(e.target.value) },
                        }))
                      }
                      className="md:col-span-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-center"
                      title="Orden"
                    />
                    <input
                      type="text"
                      value={edit.nombre}
                      onChange={(e) =>
                        setPeriodEdits((prev) => ({
                          ...prev,
                          [p.id_periodo]: { ...edit, nombre: e.target.value },
                        }))
                      }
                      className="md:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm font-medium"
                    />
                    <input
                      type="date"
                      value={edit.fecha_inicio}
                      onChange={(e) =>
                        setPeriodEdits((prev) => ({
                          ...prev,
                          [p.id_periodo]: { ...edit, fecha_inicio: e.target.value },
                        }))
                      }
                      className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      value={edit.fecha_fin}
                      onChange={(e) =>
                        setPeriodEdits((prev) => ({
                          ...prev,
                          [p.id_periodo]: { ...edit, fecha_fin: e.target.value },
                        }))
                      }
                      className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs"
                    />
                    <div className="md:col-span-4 flex items-center justify-end gap-1.5">
                      {p.activo ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          En curso
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSavePeriodo(p.id_periodo, true)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Activar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSavePeriodo(p.id_periodo)}
                        className="inline-flex items-center gap-1 rounded-lg bf-accent-bg px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-95"
                        title="Guardar cambios"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePeriodo(p.id_periodo)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        title="Eliminar trimestre"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Agregar periodo extra */}
            <form
              onSubmit={handleCreatePeriodo}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800"
            >
              <input
                type="number"
                min={1}
                value={perOrden}
                onChange={(e) => setPerOrden(Number(e.target.value))}
                placeholder="#"
                className="md:col-span-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs text-center"
              />
              <input
                type="text"
                required
                value={perNombre}
                onChange={(e) => setPerNombre(e.target.value)}
                placeholder="Nuevo periodo (ej. Trimestre 4 o Extraordinario)"
                className="md:col-span-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={perInicio}
                onChange={(e) => setPerInicio(e.target.value)}
                className="md:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              />
              <input
                type="date"
                value={perFin}
                onChange={(e) => setPerFin(e.target.value)}
                className="md:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={savingPeriodo}
                className="md:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="h-4 w-4 bf-accent-text" />
                Agregar periodo
              </button>
            </form>
          </>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Crea un ciclo escolar arriba para administrar sus trimestres.
          </p>
        )}
      </section>
    </div>
  );
}
