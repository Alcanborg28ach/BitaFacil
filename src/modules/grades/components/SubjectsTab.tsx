"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Check, Plus, Sparkles, Trash2 } from "lucide-react";
import type { Grupo, GrupoMateria, Materia } from "../types";

interface SubjectsTabProps {
  materias: Materia[];
  grupos: Grupo[];
  asignaciones: GrupoMateria[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function SubjectsTab({
  materias,
  grupos,
  asignaciones,
  onRefresh,
  onNotify,
}: SubjectsTabProps) {
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<"Regular" | "Especial">("Regular");
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<number>(
    grupos[0]?.id_grupo ?? 0
  );

  useEffect(() => {
    if (!selectedGroupId && grupos[0]) {
      setSelectedGroupId(grupos[0].id_grupo);
    }
  }, [grupos, selectedGroupId]);

  const groupAssignments = asignaciones.filter(
    (a) => a.id_grupo === selectedGroupId
  );

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/grades/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, tipo }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo crear la materia.", "error");
        return;
      }
      setNombre("");
      onNotify("Materia agregada a tu catálogo.");
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedSuggested() {
    setSeeding(true);
    try {
      const res = await fetch("/api/grades/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seedSuggested: true }),
      });
      if (res.ok) {
        onNotify("Materias básicas cargadas en tu catálogo.");
        await onRefresh();
      }
    } finally {
      setSeeding(false);
    }
  }

  async function handleDeleteSubject(id: number) {
    if (!confirm("¿Eliminar esta materia de tu catálogo?")) return;
    const res = await fetch(`/api/grades/subjects?id=${id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo eliminar la materia.", "error");
      return;
    }
    onNotify("Materia eliminada.");
    await onRefresh();
  }

  async function handleToggleAssignment(materia: Materia) {
    if (!selectedGroupId) return;
    const existing = groupAssignments.find(
      (a) => a.id_materia === materia.id_materia
    );

    if (existing) {
      const res = await fetch(
        `/api/grades/assignments?id=${existing.id_asignacion}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(
          data.error ?? "No se pudo quitar la materia del grupo.",
          "error"
        );
        return;
      }
      onNotify(`${materia.nombre} retirada del grupo.`);
    } else {
      const res = await fetch("/api/grades/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: selectedGroupId,
          id_materia: materia.id_materia,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo asignar la materia.", "error");
        return;
      }
      onNotify(`${materia.nombre} asignada al grupo.`);
    }

    await onRefresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Catálogo de materias del profesor */}
      <section className="lg:col-span-6 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Catálogo de Materias
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Crea materias regulares o especiales (inglés, artes, ed. física).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSeedSuggested}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 bf-accent-text" />
            Cargar básicas
          </button>
        </div>

        <form onSubmit={handleCreateSubject} className="flex flex-wrap gap-2">
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Matemáticas, Robótica..."
            className="flex-1 min-w-[160px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
          <select
            value={tipo}
            onChange={(e) =>
              setTipo(e.target.value as "Regular" | "Especial")
            }
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="Regular">Regular</option>
            <option value="Especial">Especial</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            Agregar
          </button>
        </form>

        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {materias.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Aún no hay materias. Usa &ldquo;Cargar básicas&rdquo; o crea una arriba.
            </p>
          ) : (
            materias.map((m) => (
              <div
                key={m.id_materia}
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {m.nombre}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      m.tipo === "Regular"
                        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {m.tipo}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSubject(m.id_materia)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  title="Eliminar materia"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Asignación de materias por grupo */}
      <section className="lg:col-span-6 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Materias asignadas al Grupo
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Activa las materias que se evalúan en cada salón.
            </p>
          </div>

          {grupos.length > 0 && (
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(Number(e.target.value))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-accent"
            >
              {grupos.map((g) => (
                <option key={g.id_grupo} value={g.id_grupo}>
                  {g.grado}° {g.seccion} ({g.turno}) · {g.escuela_nombre}
                </option>
              ))}
            </select>
          )}
        </div>

        {grupos.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Crea al menos un grupo en la pestaña <em>Grupos y Alumnos</em> para
            asignarle materias.
          </p>
        ) : materias.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Agrega materias en tu catálogo a la izquierda primero.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {materias.map((mat) => {
              const assigned = groupAssignments.some(
                (a) => a.id_materia === mat.id_materia
              );
              return (
                <button
                  key={mat.id_materia}
                  type="button"
                  onClick={() => handleToggleAssignment(mat)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                    assigned
                      ? "bf-accent-soft-bg border-current bf-accent-text"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold">{mat.nombre}</p>
                    <p className="text-[11px] opacity-75">{mat.tipo}</p>
                  </div>
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                      assigned
                        ? "bf-accent-bg border-transparent text-white"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {assigned && <Check className="h-3.5 w-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
