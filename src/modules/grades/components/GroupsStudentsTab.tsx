"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ClipboardPaste,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  AlumnoInscrito,
  CicloEscolar,
  Escuela,
  Grupo,
} from "../types";

interface GroupsStudentsTabProps {
  escuelas: Escuela[];
  ciclos: CicloEscolar[];
  grupos: Grupo[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: "success" | "error") => void;
}

export function GroupsStudentsTab({
  escuelas,
  ciclos,
  grupos,
  onRefresh,
  onNotify,
}: GroupsStudentsTabProps) {
  // Nuevo grupo
  const [idEscuela, setIdEscuela] = useState<number>(
    escuelas[0]?.id_escuela ?? 0
  );
  const [idCiclo, setIdCiclo] = useState<number>(
    ciclos.find((c) => c.activo)?.id_ciclo ?? ciclos[0]?.id_ciclo ?? 0
  );
  const [grado, setGrado] = useState<number>(1);
  const [seccion, setSeccion] = useState("A");
  const [turno, setTurno] = useState("Matutino");
  const [savingGroup, setSavingGroup] = useState(false);

  // Grupo seleccionado y sus alumnos
  const [selectedGroupId, setSelectedGroupId] = useState<number>(
    grupos[0]?.id_grupo ?? 0
  );
  const [alumnos, setAlumnos] = useState<AlumnoInscrito[]>([]);
  const [loadingAlumnos, setLoadingAlumnos] = useState(false);

  // Modo de alta: individual o pegado rápido
  const [addMode, setAddMode] = useState<"single" | "bulk">("single");
  const [alNombre, setAlNombre] = useState("");
  const [alPaterno, setAlPaterno] = useState("");
  const [alMaterno, setAlMaterno] = useState("");
  const [alContacto, setAlContacto] = useState("");
  const [alNombreContacto, setAlNombreContacto] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [savingStudent, setSavingStudent] = useState(false);

  useEffect(() => {
    if (!idEscuela && escuelas[0]) setIdEscuela(escuelas[0].id_escuela);
  }, [escuelas, idEscuela]);

  useEffect(() => {
    if (!idCiclo && ciclos[0]) {
      setIdCiclo(ciclos.find((c) => c.activo)?.id_ciclo ?? ciclos[0].id_ciclo);
    }
  }, [ciclos, idCiclo]);

  useEffect(() => {
    if (!selectedGroupId && grupos[0]) {
      setSelectedGroupId(grupos[0].id_grupo);
    }
  }, [grupos, selectedGroupId]);

  const loadStudents = useCallback(async (groupId: number) => {
    if (!groupId) {
      setAlumnos([]);
      return;
    }
    setLoadingAlumnos(true);
    try {
      const res = await fetch(`/api/grades/students?groupId=${groupId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { alumnos: AlumnoInscrito[] };
        setAlumnos(data.alumnos);
      }
    } finally {
      setLoadingAlumnos(false);
    }
  }, []);

  useEffect(() => {
    if (selectedGroupId) {
      void loadStudents(selectedGroupId);
    }
  }, [selectedGroupId, loadStudents]);

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    setSavingGroup(true);
    try {
      const res = await fetch("/api/grades/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_escuela: idEscuela,
          id_ciclo: idCiclo,
          grado,
          seccion,
          turno,
        }),
      });
      const data = (await res.json()) as { grupo?: Grupo; error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo crear el grupo.", "error");
        return;
      }
      if (data.grupo) setSelectedGroupId(data.grupo.id_grupo);
      onNotify("Grupo creado correctamente.");
      await onRefresh();
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleDeleteGroup(id: number) {
    if (!confirm("¿Eliminar este grupo? Debe no tener alumnos ni materias.")) return;
    const res = await fetch(`/api/grades/groups?id=${id}`, { method: "DELETE" });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo eliminar el grupo.", "error");
      return;
    }
    if (selectedGroupId === id) setSelectedGroupId(0);
    onNotify("Grupo eliminado.");
    await onRefresh();
  }

  async function handleAddSingleStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGroupId) return;
    setSavingStudent(true);
    try {
      const res = await fetch("/api/grades/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: selectedGroupId,
          nombre: alNombre,
          apellido_paterno: alPaterno,
          apellido_materno: alMaterno,
          contacto_uno: alContacto,
          nombre_contacto_uno: alNombreContacto,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo agregar al alumno.", "error");
        return;
      }
      setAlNombre("");
      setAlPaterno("");
      setAlMaterno("");
      setAlContacto("");
      setAlNombreContacto("");
      onNotify("Alumno inscrito en el grupo.");
      await loadStudents(selectedGroupId);
      await onRefresh();
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleAddBulkStudents(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGroupId) return;
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    setSavingStudent(true);
    try {
      const res = await fetch("/api/grades/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: selectedGroupId,
          bulkLines: lines,
        }),
      });
      const data = (await res.json()) as { added?: number; error?: string };
      if (!res.ok) {
        onNotify(data.error ?? "No se pudo importar la lista.", "error");
        return;
      }
      setBulkText("");
      onNotify(`${data.added ?? lines.length} alumnos inscritos correctamente.`);
      await loadStudents(selectedGroupId);
      await onRefresh();
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleStatusChange(
    idInscripcion: number,
    estatus: "Activo" | "Baja" | "Egresado"
  ) {
    const res = await fetch("/api/grades/students", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_inscripcion: idInscripcion, estatus }),
    });
    if (res.ok) {
      await loadStudents(selectedGroupId);
      await onRefresh();
    }
  }

  async function handleRemoveEnrollment(idInscripcion: number) {
    if (!confirm("¿Quitar a este alumno del grupo?")) return;
    const res = await fetch(
      `/api/grades/students?inscripcionId=${idInscripcion}`,
      { method: "DELETE" }
    );
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      onNotify(data.error ?? "No se pudo quitar al alumno.", "error");
      return;
    }
    onNotify("Alumno retirado del grupo.");
    await loadStudents(selectedGroupId);
    await onRefresh();
  }

  const activeGroup = grupos.find((g) => g.id_grupo === selectedGroupId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Columna izquierda: Grupos */}
      <section className="lg:col-span-5 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Mis Grupos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Crea tus salones y selecciona uno para ver sus alumnos.
            </p>
          </div>
        </div>

        {escuelas.length === 0 || ciclos.length === 0 ? (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl p-3">
            Primero registra al menos una <strong>Escuela</strong> y un{" "}
            <strong>Ciclo Escolar</strong> en la pestaña{" "}
            <em>Escuelas y Trimestres</em>.
          </p>
        ) : (
          <form onSubmit={handleCreateGroup} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={idEscuela}
                onChange={(e) => setIdEscuela(Number(e.target.value))}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                {escuelas.map((e) => (
                  <option key={e.id_escuela} value={e.id_escuela}>
                    {e.nombre}
                  </option>
                ))}
              </select>
              <select
                value={idCiclo}
                onChange={(e) => setIdCiclo(Number(e.target.value))}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                {ciclos.map((c) => (
                  <option key={c.id_ciclo} value={c.id_ciclo}>
                    Ciclo {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={1}
                max={12}
                required
                value={grado}
                onChange={(e) => setGrado(Number(e.target.value))}
                placeholder="Grado"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                maxLength={10}
                value={seccion}
                onChange={(e) => setSeccion(e.target.value.toUpperCase())}
                placeholder="Sección (A)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <select
                value={turno}
                onChange={(e) => setTurno(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs"
              >
                <option value="Matutino">Matutino</option>
                <option value="Vespertino">Vespertino</option>
                <option value="Completo">Completo</option>
                <option value="Nocturno">Nocturno</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={savingGroup}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              Crear grupo
            </button>
          </form>
        )}

        <div className="space-y-2">
          {grupos.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Aún no tienes grupos creados.
            </p>
          ) : (
            grupos.map((g) => {
              const active = g.id_grupo === selectedGroupId;
              return (
                <div
                  key={g.id_grupo}
                  onClick={() => setSelectedGroupId(g.id_grupo)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
                    active
                      ? "bf-accent-soft-bg border-current bf-accent-text"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {g.grado}° {g.seccion}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        · {g.turno}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {g.escuela_nombre} · {g.ciclo_nombre} ·{" "}
                      <strong>{g.total_alumnos ?? 0} alumnos</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteGroup(g.id_grupo);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    title="Eliminar grupo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Columna derecha: Lista de alumnos del grupo */}
      <section className="lg:col-span-7 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {activeGroup
                ? `Alumnos de ${activeGroup.grado}° ${activeGroup.seccion} (${activeGroup.turno})`
                : "Lista de Alumnos"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registra uno por uno o pega tu lista completa de golpe.
            </p>
          </div>

          {activeGroup && (
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setAddMode("single")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  addMode === "single"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Individual
              </button>
              <button
                type="button"
                onClick={() => setAddMode("bulk")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  addMode === "bulk"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Pegar lista
              </button>
            </div>
          )}
        </div>

        {!activeGroup ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Selecciona o crea un grupo a la izquierda para gestionar sus alumnos.
          </p>
        ) : (
          <>
            {addMode === "single" ? (
              <form onSubmit={handleAddSingleStudent} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={alNombre}
                    onChange={(e) => setAlNombre(e.target.value)}
                    placeholder="Nombre(s)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={alPaterno}
                    onChange={(e) => setAlPaterno(e.target.value)}
                    placeholder="Apellido paterno"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={alMaterno}
                    onChange={(e) => setAlMaterno(e.target.value)}
                    placeholder="Apellido materno"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={alNombreContacto}
                    onChange={(e) => setAlNombreContacto(e.target.value)}
                    placeholder="Nombre de tutor (opcional)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={alContacto}
                    onChange={(e) => setAlContacto(e.target.value)}
                    placeholder="Teléfono tutor (opcional)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={savingStudent}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    Inscribir alumno
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAddBulkStudents} className="space-y-2.5">
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={
                    "Pega un alumno por línea, por ejemplo:\nSofía Ramírez López\nMateo Hernández Cruz\nValentina García Morales"
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm outline-none focus:ring-2 focus:ring-accent"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingStudent}
                    className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                    Inscribir lista completa
                  </button>
                </div>
              </form>
            )}

            {/* Tabla de alumnos inscritos */}
            {loadingAlumnos ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Cargando alumnos...
              </div>
            ) : alumnos.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                Este grupo aún no tiene alumnos inscritos.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold w-12">#</th>
                      <th className="px-3 py-2.5 font-semibold">Alumno</th>
                      <th className="px-3 py-2.5 font-semibold hidden sm:table-cell">
                        Contacto
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Estatus</th>
                      <th className="px-3 py-2.5 text-right w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {alumnos.map((al, idx) => (
                      <tr key={al.id_inscripcion}>
                        <td className="px-3 py-2 font-semibold text-slate-500">
                          {al.numero_lista ?? idx + 1}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                          {al.apellido_paterno}{" "}
                          {al.apellido_materno ?? ""}, {al.nombre}
                        </td>
                        <td className="px-3 py-2 text-slate-500 hidden sm:table-cell">
                          {al.contacto_uno
                            ? `${al.nombre_contacto_uno ?? "Tutor"}: ${al.contacto_uno}`
                            : "—"}
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={al.estatus}
                            onChange={(e) =>
                              handleStatusChange(
                                al.id_inscripcion,
                                e.target.value as "Activo" | "Baja" | "Egresado"
                              )
                            }
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-[11px] font-medium"
                          >
                            <option value="Activo">Activo</option>
                            <option value="Baja">Baja</option>
                            <option value="Egresado">Egresado</option>
                          </select>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveEnrollment(al.id_inscripcion)
                            }
                            className="rounded-lg p-1 text-slate-400 hover:text-red-600"
                            title="Quitar del grupo"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
