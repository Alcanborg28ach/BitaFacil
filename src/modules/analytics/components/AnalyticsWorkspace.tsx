"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Filter,
  Loader2,
  Users,
} from "lucide-react";
import {
  getPerformanceLevel,
  getScoreBadgeClass,
  PERFORMANCE_LEVELS,
  type PerformanceLevelKey,
} from "@/core/grading/levels";

interface AnalyticsResponse {
  filters: {
    ciclos: { id_ciclo: number; nombre: string; activo: boolean }[];
    periodos: {
      id_periodo: number;
      id_ciclo: number;
      nombre: string;
      orden: number;
      activo: boolean;
    }[];
    grupos: {
      id_grupo: number;
      id_ciclo: number;
      label: string;
      escuela_nombre: string;
    }[];
  };
  overall: {
    esperado: number;
    desarrollo: number;
    apoyo: number;
    sinDatos: number;
    total_evaluados: number;
    promedio_general: number | null;
    rubros: {
      conducta: number | null;
      participacion: number | null;
      asistencia: number | null;
      examen: number | null;
      trabajos: number | null;
      promedio_general: number | null;
      evaluados: number;
    };
  };
  campos: {
    id_materia: number;
    nombre: string;
    tipo: string;
    promedio: number;
    total_alumnos: number;
    esperado: number;
    desarrollo: number;
    apoyo: number;
  }[];
  alumnos: {
    id_alumno: number;
    nombre_completo: string;
    grupo_label: string;
    promedio_actividades: number | null;
    promedio_cierre: number | null;
    promedio_final: number | null;
    nivel: PerformanceLevelKey | null;
  }[];
}

const MONTHS = [
  { value: "", label: "Todos los meses" },
  { value: "1", label: "Enero" },
  { value: "2", label: "Febrero" },
  { value: "3", label: "Marzo" },
  { value: "4", label: "Abril" },
  { value: "5", label: "Mayo" },
  { value: "6", label: "Junio" },
  { value: "7", label: "Julio" },
  { value: "8", label: "Agosto" },
  { value: "9", label: "Septiembre" },
  { value: "10", label: "Octubre" },
  { value: "11", label: "Noviembre" },
  { value: "12", label: "Diciembre" },
];

export function AnalyticsWorkspace() {
  const [cicloId, setCicloId] = useState("");
  const [periodoId, setPeriodoId] = useState("");
  const [month, setMonth] = useState("");
  const [groupId, setGroupId] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | PerformanceLevelKey>(
    "all"
  );

  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (cicloId) qs.set("cicloId", cicloId);
      if (periodoId) qs.set("periodoId", periodoId);
      if (month) qs.set("month", month);
      if (groupId) qs.set("groupId", groupId);

      const res = await fetch(`/api/analytics?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as AnalyticsResponse & {
        error?: string;
        code?: string;
      };

      if (res.status === 403 && json.code === "DEMO_MODE") {
        setDemoBlocked(true);
        return;
      }

      if (!res.ok) {
        setErrorMsg(json.error ?? "No se pudieron cargar las gráficas.");
        return;
      }

      setDemoBlocked(false);
      setData(json);
    } catch {
      setErrorMsg("Error de red al cargar gráficas.");
    } finally {
      setLoading(false);
    }
  }, [cicloId, periodoId, month, groupId]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const filteredPeriods = useMemo(() => {
    if (!data) return [];
    if (!cicloId) return data.filters.periodos;
    return data.filters.periodos.filter((p) => String(p.id_ciclo) === cicloId);
  }, [data, cicloId]);

  const filteredGroups = useMemo(() => {
    if (!data) return [];
    if (!cicloId) return data.filters.grupos;
    return data.filters.grupos.filter((g) => String(g.id_ciclo) === cicloId);
  }, [data, cicloId]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    if (levelFilter === "all") return data.alumnos;
    return data.alumnos.filter((a) => a.nivel === levelFilter);
  }, [data, levelFilter]);

  const totalEval = data?.overall.total_evaluados ?? 0;
  const pct = (count: number) =>
    totalEval > 0 ? Math.round((count / totalEval) * 100) : 0;

  const rubroBars = useMemo(() => {
    if (!data) return [];
    const r = data.overall.rubros;
    return [
      { label: "Conducta", value: r.conducta },
      { label: "Participación", value: r.participacion },
      { label: "Asistencia", value: r.asistencia },
      { label: "Examen", value: r.examen },
      { label: "Trabajos", value: r.trabajos },
      { label: "Promedio Gral.", value: r.promedio_general },
    ];
  }, [data]);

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
            <BarChart3 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Área de Gráficas y Resultados
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Análisis general y por campo formativo (materia) filtrado por
              ciclo, trimestre y mes.
            </p>
          </div>
        </div>
      </div>

      {demoBlocked ? (
        <div className="bf-card border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-6 space-y-3">
          <p className="font-bold text-sm text-amber-800 dark:text-amber-300">
            Inicia sesión con tu cuenta PostgreSQL para ver tus gráficas
          </p>
          <Link
            href="/login"
            className="inline-flex items-center rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      ) : (
        <>
          {/* Barra de filtros: Ciclo, Trimestre, Mes, Grupo */}
          <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Filter className="h-4 w-4 bf-accent-text" />
              Filtros de consulta
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Ciclo escolar
                </label>
                <select
                  value={cicloId}
                  onChange={(e) => {
                    setCicloId(e.target.value);
                    setPeriodoId("");
                    setGroupId("");
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Todos los ciclos</option>
                  {data?.filters.ciclos.map((c) => (
                    <option key={c.id_ciclo} value={String(c.id_ciclo)}>
                      Ciclo {c.nombre} {c.activo ? "(Activo)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Trimestre
                </label>
                <select
                  value={periodoId}
                  onChange={(e) => setPeriodoId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Todos los trimestres</option>
                  {filteredPeriods.map((p) => (
                    <option key={p.id_periodo} value={String(p.id_periodo)}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Mes
                </label>
                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Grupo
                </label>
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Todos mis grupos</option>
                  {filteredGroups.map((g) => (
                    <option key={g.id_grupo} value={String(g.id_grupo)}>
                      {g.label} · {g.escuela_nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {loading ? (
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              Calculando gráficas...
            </div>
          ) : errorMsg ? (
            <div className="bf-card border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {errorMsg}
            </div>
          ) : data ? (
            <>
              {/* Semáforo general KPIs */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">
                    Promedio General
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-slate-900 dark:text-white">
                      {data.overall.promedio_general !== null
                        ? data.overall.promedio_general.toFixed(1)
                        : "—"}
                    </span>
                    <span className="text-xs text-slate-500">
                      ({totalEval} evaluados)
                    </span>
                  </div>
                </div>

                {(["esperado", "desarrollo", "apoyo"] as const).map((key) => {
                  const lvl = PERFORMANCE_LEVELS[key];
                  const count = data.overall[key];
                  return (
                    <div
                      key={key}
                      className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          {lvl.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${lvl.badgeClass}`}
                        >
                          {lvl.rangeLabel}
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span
                          className="text-3xl font-bold"
                          style={{ color: lvl.colorHex }}
                        >
                          {count}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          alumnos ({pct(count)}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Barra apilada general + Gráfica de rubros de Cierre de Trimestre */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-5 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Distribución por Nivel de Desempeño
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Porcentaje de alumnos en cada nivel con la escala oficial.
                    </p>
                  </div>

                  {totalEval === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      No hay calificaciones registradas para estos filtros.
                    </p>
                  ) : (
                    <>
                      {/* Barra proporcional */}
                      <div className="h-8 w-full rounded-xl overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                        {data.overall.esperado > 0 && (
                          <div
                            className="bg-emerald-500 flex items-center justify-center text-[11px] font-bold text-white transition-all"
                            style={{ width: `${pct(data.overall.esperado)}%` }}
                            title={`Nivel esperado: ${pct(data.overall.esperado)}%`}
                          >
                            {pct(data.overall.esperado) >= 12
                              ? `${pct(data.overall.esperado)}%`
                              : ""}
                          </div>
                        )}
                        {data.overall.desarrollo > 0 && (
                          <div
                            className="bg-orange-500 flex items-center justify-center text-[11px] font-bold text-white transition-all"
                            style={{
                              width: `${pct(data.overall.desarrollo)}%`,
                            }}
                            title={`En desarrollo: ${pct(data.overall.desarrollo)}%`}
                          >
                            {pct(data.overall.desarrollo) >= 12
                              ? `${pct(data.overall.desarrollo)}%`
                              : ""}
                          </div>
                        )}
                        {data.overall.apoyo > 0 && (
                          <div
                            className="bg-red-500 flex items-center justify-center text-[11px] font-bold text-white transition-all"
                            style={{ width: `${pct(data.overall.apoyo)}%` }}
                            title={`Requiere apoyo: ${pct(data.overall.apoyo)}%`}
                          >
                            {pct(data.overall.apoyo) >= 12
                              ? `${pct(data.overall.apoyo)}%`
                              : ""}
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 pt-2">
                        {(["esperado", "desarrollo", "apoyo"] as const).map(
                          (k) => {
                            const lvl = PERFORMANCE_LEVELS[k];
                            const val = data.overall[k];
                            const p = pct(val);
                            return (
                              <div key={k} className="space-y-1">
                                <div className="flex justify-between text-xs font-semibold">
                                  <span className="text-slate-700 dark:text-slate-200">
                                    {lvl.label} ({lvl.rangeLabel})
                                  </span>
                                  <span>
                                    {val} ({p}%)
                                  </span>
                                </div>
                                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${lvl.barClass}`}
                                    style={{ width: `${p}%` }}
                                  />
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </>
                  )}
                </section>

                {/* Gráfica de barras por rubro de Cierre de Trimestre */}
                <section className="lg:col-span-7 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Rubros de Cierre de Trimestre
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Promedio grupal de Conducta, Participación, Asistencia,
                        Examen y Trabajos.
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {data.overall.rubros.evaluados} alumnos
                    </span>
                  </div>

                  {data.overall.rubros.evaluados === 0 ? (
                    <div className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                      <p>
                        Aún no hay capturas en <strong>Cierre de Trimestre</strong>{" "}
                        para este filtro.
                      </p>
                      <Link
                        href="/modulos/calificaciones?tab=cierre"
                        className="inline-block font-semibold bf-accent-text hover:underline"
                      >
                        Ir a capturar Cierre de Trimestre →
                      </Link>
                    </div>
                  ) : (
                    <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4">
                      {rubroBars.map((bar) => {
                        const val = bar.value ?? 0;
                        const lvl = getPerformanceLevel(bar.value);
                        const heightPct = Math.max(8, Math.round((val / 10) * 100));
                        return (
                          <div
                            key={bar.label}
                            className="flex flex-col items-center h-full justify-end gap-1.5"
                          >
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {bar.value !== null ? bar.value.toFixed(1) : "—"}
                            </span>
                            <div className="w-full max-w-[44px] h-36 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-end overflow-hidden">
                              <div
                                className={`w-full rounded-t-lg transition-all ${
                                  lvl ? lvl.barClass : "bg-slate-300"
                                }`}
                                style={{ height: `${heightPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 text-center leading-tight">
                              {bar.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Sección 2: Gráficas por Campo (Materia) */}
              <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bf-accent-soft-bg bf-accent-text">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Gráficas por Campo Formativo (Materia)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Promedio y distribución de niveles en cada materia
                      evaluada.
                    </p>
                  </div>
                </div>

                {data.campos.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    No hay actividades calificadas por materia en el filtro
                    seleccionado.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.campos.map((campo) => {
                      const lvl = getPerformanceLevel(campo.promedio);
                      const pEsp =
                        campo.total_alumnos > 0
                          ? Math.round((campo.esperado / campo.total_alumnos) * 100)
                          : 0;
                      const pDes =
                        campo.total_alumnos > 0
                          ? Math.round((campo.desarrollo / campo.total_alumnos) * 100)
                          : 0;
                      const pApo =
                        campo.total_alumnos > 0
                          ? Math.round((campo.apoyo / campo.total_alumnos) * 100)
                          : 0;

                      return (
                        <div
                          key={campo.id_materia}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {campo.nombre}
                              </h3>
                              <p className="text-[11px] text-slate-500">
                                Campo {campo.tipo} · {campo.total_alumnos} alumnos
                              </p>
                            </div>
                            <span
                              className={`rounded-xl px-2.5 py-1 text-sm font-bold ${getScoreBadgeClass(
                                campo.promedio
                              )}`}
                            >
                              {campo.promedio.toFixed(1)}
                            </span>
                          </div>

                          {/* Barra de promedio sobre 10 */}
                          <div className="space-y-1">
                            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  lvl ? lvl.barClass : "bg-slate-400"
                                }`}
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round((campo.promedio / 10) * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>

                          {/* Distribución apilada de alumnos en este campo */}
                          <div className="space-y-1.5 pt-1">
                            <div className="h-4 w-full rounded-lg overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                              {campo.esperado > 0 && (
                                <div
                                  className="bg-emerald-500"
                                  style={{ width: `${pEsp}%` }}
                                />
                              )}
                              {campo.desarrollo > 0 && (
                                <div
                                  className="bg-orange-500"
                                  style={{ width: `${pDes}%` }}
                                />
                              )}
                              {campo.apoyo > 0 && (
                                <div
                                  className="bg-red-500"
                                  style={{ width: `${pApo}%` }}
                                />
                              )}
                            </div>

                            <div className="flex flex-wrap justify-between gap-1 text-[11px] font-semibold">
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Esperado: {campo.esperado} ({pEsp}%)
                              </span>
                              <span className="text-orange-600 dark:text-orange-400">
                                Desarrollo: {campo.desarrollo} ({pDes}%)
                              </span>
                              <span className="text-red-600 dark:text-red-400">
                                Apoyo: {campo.apoyo} ({pApo}%)
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Sección 3: Tabla de alumnos por nivel (A-Z apellido paterno) */}
              <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 bf-accent-text" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Resumen de Alumnos (A–Z apellido paterno)
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLevelFilter("all")}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                        levelFilter === "all"
                          ? "bf-accent-bg border-transparent text-white"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Todos ({data.alumnos.length})
                    </button>
                    {(["esperado", "desarrollo", "apoyo"] as const).map((k) => {
                      const lvl = PERFORMANCE_LEVELS[k];
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setLevelFilter(k)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                            levelFilter === k
                              ? "border-slate-900 dark:border-white " +
                                lvl.badgeClass
                              : "border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {lvl.label} ({data.overall[k]})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredStudents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No hay alumnos en esta categoría.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                        <tr>
                          <th className="px-3 py-2.5 w-10">#</th>
                          <th className="px-3 py-2.5">Alumno</th>
                          <th className="px-3 py-2.5">Grupo</th>
                          <th className="px-3 py-2.5 text-center">
                            Prom. Campos
                          </th>
                          <th className="px-3 py-2.5 text-center">
                            Cierre Trim.
                          </th>
                          <th className="px-3 py-2.5 text-center">Nivel</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredStudents.map((st, idx) => {
                          const lvl = getPerformanceLevel(st.promedio_final);
                          return (
                            <tr key={st.id_alumno}>
                              <td className="px-3 py-2 font-semibold text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                                {st.nombre_completo}
                              </td>
                              <td className="px-3 py-2 text-slate-500">
                                {st.grupo_label}
                              </td>
                              <td className="px-3 py-2 text-center font-semibold">
                                {st.promedio_actividades !== null
                                  ? st.promedio_actividades.toFixed(1)
                                  : "—"}
                              </td>
                              <td className="px-3 py-2 text-center font-semibold">
                                {st.promedio_cierre !== null
                                  ? st.promedio_cierre.toFixed(1)
                                  : "—"}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {lvl ? (
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${lvl.badgeClass}`}
                                  >
                                    {lvl.label} ({st.promedio_final?.toFixed(1)})
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Sin datos</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
