"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  DAY_TYPE_META,
  type CalendarActivityItem,
  type CalendarDayConfig,
  type CalendarPayload,
  type CalendarSettings,
  type DayType,
} from "../types";

const DAY_NAMES_ISO = [
  { iso: 1, short: "Lun", label: "Lunes" },
  { iso: 2, short: "Mar", label: "Martes" },
  { iso: 3, short: "Mié", label: "Miércoles" },
  { iso: 4, short: "Jue", label: "Jueves" },
  { iso: 5, short: "Vie", label: "Viernes" },
  { iso: 6, short: "Sáb", label: "Sábado" },
  { iso: 7, short: "Dom", label: "Domingo" },
];

function formatMonthParam(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getIsoWeekday(year: number, monthIdx: number, day: number): number {
  const jsDay = new Date(year, monthIdx, day).getDay(); // 0=Dom..6=Sab
  return jsDay === 0 ? 7 : jsDay; // 1=Lun..7=Dom
}

function toIsoDate(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function CalendarWorkspace() {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(
    () => toIsoDate(today.getFullYear(), today.getMonth(), today.getDate()),
    [today]
  );

  const [currentMonth, setCurrentMonth] = useState<string>(() =>
    formatMonthParam(new Date())
  );
  const [schoolFilter, setSchoolFilter] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const [payload, setPayload] = useState<CalendarPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Panel de configuración base
  const [showSettings, setShowSettings] = useState(false);
  const [draftSettings, setDraftSettings] = useState<CalendarSettings>({
    actividades_por_dia_default: 3,
    dias_laborables: [1, 2, 3, 4, 5],
    inicio_semana: 1,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Editor del día seleccionado
  const [dayType, setDayType] = useState<DayType>("Normal");
  const [dayTitle, setDayTitle] = useState("");
  const [dayNotes, setDayNotes] = useState("");
  const [useCustomLimit, setUseCustomLimit] = useState(false);
  const [customLimit, setCustomLimit] = useState<number>(3);
  const [dayColor, setDayColor] = useState("#4F46E5");
  const [daySchoolScope, setDaySchoolScope] = useState<string>("");
  const [savingDay, setSavingDay] = useState(false);
  const [seedingHolidays, setSeedingHolidays] = useState(false);

  // Formulario rápido para programar actividad en el día seleccionado
  const [showQuickAct, setShowQuickAct] = useState(false);
  const [quickAsignacionId, setQuickAsignacionId] = useState<number>(0);
  const [quickPeriodoId, setQuickPeriodoId] = useState<number>(0);
  const [quickNombre, setQuickNombre] = useState("");
  const [quickPorcentaje, setQuickPorcentaje] = useState("100");
  const [quickMax, setQuickMax] = useState("10");
  const [savingQuickAct, setSavingQuickAct] = useState(false);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((curr) => (curr?.message === message ? null : curr));
      }, 3600);
    },
    []
  );

  const loadCalendar = useCallback(async () => {
    setLoadError(null);
    try {
      const qs = new URLSearchParams({ month: currentMonth });
      if (schoolFilter) qs.set("schoolId", schoolFilter);

      const res = await fetch(`/api/calendar?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as CalendarPayload & {
        error?: string;
        code?: string;
      };

      if (res.status === 403 && json.code === "DEMO_MODE") {
        setDemoBlocked(true);
        return;
      }

      if (!res.ok) {
        setLoadError(json.error ?? "No se pudo cargar el calendario.");
        return;
      }

      setDemoBlocked(false);
      setPayload(json);
      setDraftSettings(json.settings);

      if (json.asignaciones.length > 0 && !quickAsignacionId) {
        setQuickAsignacionId(json.asignaciones[0].id_asignacion);
      }
      if (json.periodos.length > 0 && !quickPeriodoId) {
        const activePer =
          json.periodos.find((p) => p.activo) ?? json.periodos[0];
        setQuickPeriodoId(activePer.id_periodo);
      }
    } catch {
      setLoadError("Error de red al cargar el calendario.");
    } finally {
      setLoading(false);
    }
  }, [currentMonth, schoolFilter, quickAsignacionId, quickPeriodoId]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  // Mapa rápido por fecha YYYY-MM-DD (si hay config de escuela específica, tiene prioridad sobre global)
  const dayConfigMap = useMemo(() => {
    const map: Record<string, CalendarDayConfig> = {};
    if (!payload) return map;
    for (const d of payload.days) {
      if (!map[d.fecha] || d.id_escuela !== null) {
        map[d.fecha] = d;
      }
    }
    return map;
  }, [payload]);

  const activitiesByDate = useMemo(() => {
    const map: Record<string, CalendarActivityItem[]> = {};
    if (!payload) return map;
    for (const a of payload.activities) {
      const key = a.fecha_programada ?? a.fecha_entrega;
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(a);
    }
    return map;
  }, [payload]);

  // Sincroniza el editor lateral al cambiar el día seleccionado o recargar datos
  useEffect(() => {
    if (!payload) return;
    const cfg = dayConfigMap[selectedDate];
    if (cfg) {
      setDayType(cfg.tipo_dia);
      setDayTitle(cfg.titulo ?? "");
      setDayNotes(cfg.notas ?? "");
      setUseCustomLimit(cfg.limite_actividades !== null);
      setCustomLimit(
        cfg.limite_actividades ?? payload.settings.actividades_por_dia_default
      );
      setDayColor(cfg.color ?? DAY_TYPE_META[cfg.tipo_dia].defaultColor);
      setDaySchoolScope(cfg.id_escuela ? String(cfg.id_escuela) : "");
    } else {
      setDayType("Normal");
      setDayTitle("");
      setDayNotes("");
      setUseCustomLimit(false);
      setCustomLimit(payload.settings.actividades_por_dia_default);
      setDayColor("#4F46E5");
      setDaySchoolScope(schoolFilter);
    }
  }, [selectedDate, dayConfigMap, payload, schoolFilter]);

  // Celdas del mes actual
  const [yearNum, monthNum] = useMemo(() => {
    const [y, m] = currentMonth.split("-").map(Number);
    return [y, m - 1];
  }, [currentMonth]);

  const calendarCells = useMemo(() => {
    const startOnSunday = (payload?.settings.inicio_semana ?? 1) === 0;
    const firstWeekdayJs = new Date(yearNum, monthNum, 1).getDay(); // 0=Dom..6=Sab
    const leadingBlanks = startOnSunday
      ? firstWeekdayJs
      : firstWeekdayJs === 0
      ? 6
      : firstWeekdayJs - 1;

    const daysInMonth = new Date(yearNum, monthNum + 1, 0).getDate();
    const cells: ({ dateStr: string; day: number; isoWeekday: number } | null)[] =
      [];

    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateStr: toIsoDate(yearNum, monthNum, d),
        day: d,
        isoWeekday: getIsoWeekday(yearNum, monthNum, d),
      });
    }
    return cells;
  }, [yearNum, monthNum, payload?.settings.inicio_semana]);

  const orderedWeekdayHeaders = useMemo(() => {
    const startOnSunday = (payload?.settings.inicio_semana ?? 1) === 0;
    if (startOnSunday) {
      return [DAY_NAMES_ISO[6], ...DAY_NAMES_ISO.slice(0, 6)];
    }
    return DAY_NAMES_ISO;
  }, [payload?.settings.inicio_semana]);

  // Helper: límite efectivo de actividades para una fecha
  const getEffectiveLimit = useCallback(
    (dateStr: string, isoWeekday: number): { limit: number; isWorking: boolean; isCustom: boolean } => {
      const settings = payload?.settings ?? draftSettings;
      const cfg = dayConfigMap[dateStr];
      const baseWorking = settings.dias_laborables.includes(isoWeekday);

      if (cfg) {
        if (cfg.limite_actividades !== null) {
          return {
            limit: cfg.limite_actividades,
            isWorking:
              cfg.tipo_dia !== "Asueto" &&
              cfg.tipo_dia !== "DiaLibre" &&
              cfg.tipo_dia !== "CTE",
            isCustom: true,
          };
        }
        if (
          cfg.tipo_dia === "Asueto" ||
          cfg.tipo_dia === "DiaLibre" ||
          cfg.tipo_dia === "CTE"
        ) {
          return { limit: 0, isWorking: false, isCustom: true };
        }
      }

      return {
        limit: baseWorking ? settings.actividades_por_dia_default : 0,
        isWorking: baseWorking,
        isCustom: false,
      };
    },
    [payload, draftSettings, dayConfigMap]
  );

  // KPIs del mes
  const monthStats = useMemo(() => {
    let workingDays = 0;
    let nonWorkingSpecial = 0;
    let totalActivities = 0;
    let overloadedDays = 0;

    for (const cell of calendarCells) {
      if (!cell) continue;
      const cfg = dayConfigMap[cell.dateStr];
      const acts = activitiesByDate[cell.dateStr] ?? [];
      const { limit, isWorking } = getEffectiveLimit(
        cell.dateStr,
        cell.isoWeekday
      );

      totalActivities += acts.length;
      if (
        cfg &&
        (cfg.tipo_dia === "Asueto" ||
          cfg.tipo_dia === "DiaLibre" ||
          cfg.tipo_dia === "CTE")
      ) {
        nonWorkingSpecial++;
      } else if (isWorking) {
        workingDays++;
      }

      if (acts.length > limit) {
        overloadedDays++;
      }
    }

    return { workingDays, nonWorkingSpecial, totalActivities, overloadedDays };
  }, [calendarCells, dayConfigMap, activitiesByDate, getEffectiveLimit]);

  // Trimestre que coincide con el mes actual
  const overlappingPeriods = useMemo(() => {
    if (!payload) return [];
    const monthStart = `${currentMonth}-01`;
    const monthEnd = toIsoDate(
      yearNum,
      monthNum,
      new Date(yearNum, monthNum + 1, 0).getDate()
    );
    return payload.periodos.filter((p) => {
      if (!p.fecha_inicio || !p.fecha_fin) return false;
      return p.fecha_inicio <= monthEnd && p.fecha_fin >= monthStart;
    });
  }, [payload, currentMonth, yearNum, monthNum]);

  function changeMonth(delta: number) {
    const next = new Date(yearNum, monthNum + delta, 1);
    const nextStr = formatMonthParam(next);
    setCurrentMonth(nextStr);
    setSelectedDate(`${nextStr}-01`);
  }

  function goToToday() {
    setCurrentMonth(formatMonthParam(today));
    setSelectedDate(todayStr);
  }

  function handleSelectDayType(nextType: DayType) {
    setDayType(nextType);
    const meta = DAY_TYPE_META[nextType];
    setDayColor(meta.defaultColor);
    if (meta.defaultLimit !== null) {
      setUseCustomLimit(true);
      setCustomLimit(meta.defaultLimit);
    } else {
      setUseCustomLimit(false);
      setCustomLimit(payload?.settings.actividades_por_dia_default ?? 3);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/calendar/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftSettings),
      });
      if (!res.ok) {
        notify("No se pudo guardar la configuración.", "error");
        return;
      }
      notify("Configuración base del calendario guardada.");
      setShowSettings(false);
      await loadCalendar();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveDay(e: React.FormEvent) {
    e.preventDefault();
    setSavingDay(true);
    try {
      const res = await fetch("/api/calendar/days", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha: selectedDate,
          id_escuela: daySchoolScope ? Number(daySchoolScope) : null,
          tipo_dia: dayType,
          titulo: dayTitle || null,
          notas: dayNotes || null,
          limite_actividades: useCustomLimit ? customLimit : null,
          color: dayColor,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error ?? "No se pudo guardar el día.", "error");
        return;
      }
      notify("Día actualizado en el calendario.");
      await loadCalendar();
    } finally {
      setSavingDay(false);
    }
  }

  async function handleResetDay() {
    const existing = dayConfigMap[selectedDate];
    if (!existing) return;
    const res = await fetch(`/api/calendar/days?id=${existing.id_dia}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify("Día restaurado a configuración normal.");
      await loadCalendar();
    }
  }

  async function handleSeedHolidays() {
    setSeedingHolidays(true);
    try {
      const res = await fetch("/api/calendar/days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seedHolidays: true, year: yearNum }),
      });
      if (res.ok) {
        notify(`Días de asueto oficiales de ${yearNum} cargados.`);
        await loadCalendar();
      }
    } finally {
      setSeedingHolidays(false);
    }
  }

  async function handleCreateQuickActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!quickAsignacionId || !quickPeriodoId || !quickNombre.trim()) return;
    setSavingQuickAct(true);
    try {
      const res = await fetch("/api/grades/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_asignacion: quickAsignacionId,
          id_periodo: quickPeriodoId,
          nombre: quickNombre,
          porcentaje: Number(quickPorcentaje || 100),
          calificacion_maxima: Number(quickMax || 10),
          fecha_programada: selectedDate,
          fecha_entrega: selectedDate,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error ?? "No se pudo programar la actividad.", "error");
        return;
      }
      setQuickNombre("");
      setShowQuickAct(false);
      notify("Actividad programada y vinculada a Calificaciones.");
      await loadCalendar();
    } finally {
      setSavingQuickAct(false);
    }
  }

  async function handleDeleteActivity(idActividad: number) {
    if (!confirm("¿Eliminar esta actividad de tu calendario y sábana?")) return;
    const res = await fetch(`/api/grades/activities?id=${idActividad}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify("Actividad eliminada.");
      await loadCalendar();
    }
  }

  const monthTitle = new Intl.DateTimeFormat("es-MX", {
    month: "long",
    year: "numeric",
  }).format(new Date(yearNum, monthNum, 1));

  const selectedDateFormatted = useMemo(() => {
    const [sy, sm, sd] = selectedDate.split("-").map(Number);
    return new Intl.DateTimeFormat("es-MX", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(sy, sm - 1, sd));
  }, [selectedDate]);

  const selectedIsoWeekday = useMemo(() => {
    const [sy, sm, sd] = selectedDate.split("-").map(Number);
    return getIsoWeekday(sy, sm - 1, sd);
  }, [selectedDate]);

  const selectedDayActivities = activitiesByDate[selectedDate] ?? [];
  const selectedDayLimitInfo = getEffectiveLimit(
    selectedDate,
    selectedIsoWeekday
  );
  const selectedDayExisting = dayConfigMap[selectedDate];

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
              <CalendarDays className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Calendario Escolar
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Agrega días de asueto, días libres, CTE y ajusta cuántas
                actividades puedes asignar por día.
              </p>
            </div>
          </div>
        </div>

        {!demoBlocked && payload && (
          <div className="flex flex-wrap items-center gap-2">
            {payload.escuelas.length > 0 && (
              <select
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
              >
                <option value="">Todas mis escuelas</option>
                {payload.escuelas.map((esc) => (
                  <option key={esc.id_escuela} value={String(esc.id_escuela)}>
                    {esc.nombre}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleSeedHolidays}
              disabled={seedingHolidays}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5 bf-accent-text" />
              Cargar asuetos {yearNum}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showSettings
                  ? "bf-accent-bg border-transparent text-white"
                  : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Reglas base
            </button>
          </div>
        )}
      </div>

      {/* Notificación flotante */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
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
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
            <AlertCircle className="h-5 w-5" />
            Inicia sesión con tu cuenta PostgreSQL para usar el Calendario
          </div>
          <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
            Tus días de asueto, reglas diarias y actividades programadas se
            guardan en las tablas <code>calendario_configuracion</code> y{" "}
            <code>calendario_dias</code> de tu base de datos{" "}
            <strong>BitaFacil</strong>.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      ) : loading ? (
        <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          Cargando calendario escolar...
        </div>
      ) : loadError ? (
        <div className="bf-card border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-5 text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{loadError}</span>
        </div>
      ) : (
        <>
          {/* Panel desplegable de reglas base (calendario_configuracion) */}
          {showSettings && (
            <form
              onSubmit={handleSaveSettings}
              className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Reglas Base de tu Calendario
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Define tus días laborables y cuántas actividades permites
                    normalmente por día (luego puedes sobrescribir cualquier día
                    individual).
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  {savingSettings ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Guardar reglas
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Actividades por día (por defecto)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          actividades_por_dia_default: Math.max(
                            0,
                            prev.actividades_por_dia_default - 1
                          ),
                        }))
                      }
                      className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-12 text-center text-base font-bold">
                      {draftSettings.actividades_por_dia_default}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          actividades_por_dia_default: Math.min(
                            20,
                            prev.actividades_por_dia_default + 1
                          ),
                        }))
                      }
                      className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Días laborables de la semana
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DAY_NAMES_ISO.map((d) => {
                      const active = draftSettings.dias_laborables.includes(
                        d.iso
                      );
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() =>
                            setDraftSettings((prev) => ({
                              ...prev,
                              dias_laborables: active
                                ? prev.dias_laborables.filter(
                                    (x) => x !== d.iso
                                  )
                                : [...prev.dias_laborables, d.iso].sort(
                                    (a, b) => a - b
                                  ),
                            }))
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition ${
                            active
                              ? "bf-accent-bg border-transparent text-white"
                              : "border-slate-200 dark:border-slate-700 text-slate-500"
                          }`}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Inicio de semana
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          inicio_semana: 1,
                        }))
                      }
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        draftSettings.inicio_semana === 1
                          ? "bf-accent-soft-bg bf-accent-text border-current"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Lunes
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          inicio_semana: 0,
                        }))
                      }
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        draftSettings.inicio_semana === 0
                          ? "bf-accent-soft-bg bf-accent-text border-current"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      Domingo
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* KPIs del mes */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Días con clase
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {monthStats.workingDays}
              </p>
            </div>
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Asuetos / Libres / CTE
              </p>
              <p className="text-2xl font-bold text-red-500 mt-1">
                {monthStats.nonWorkingSpecial}
              </p>
            </div>
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Actividades en el mes
              </p>
              <p className="text-2xl font-bold bf-accent-text mt-1">
                {monthStats.totalActivities}
              </p>
            </div>
            <div className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Días sobrecargados
              </p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  monthStats.overloadedDays > 0
                    ? "text-amber-500"
                    : "text-emerald-600"
                }`}
              >
                {monthStats.overloadedDays}
              </p>
            </div>
          </div>

          {/* Cuerpo principal: Cuadrícula mensual + Inspector del día */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Calendario mensual */}
            <section className="xl:col-span-8 bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => changeMonth(-1)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Mes anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h2 className="text-lg font-bold capitalize text-slate-900 dark:text-white min-w-[180px] text-center">
                    {monthTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => changeMonth(1)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Mes siguiente"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goToToday}
                    className="ml-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Hoy
                  </button>
                </div>

                {overlappingPeriods.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {overlappingPeriods.map((p) => (
                      <span
                        key={p.id_periodo}
                        className="rounded-full bf-accent-soft-bg bf-accent-text px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {p.nombre}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Encabezados días de semana */}
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {orderedWeekdayHeaders.map((h) => (
                  <div
                    key={h.iso}
                    className="py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {h.short}
                  </div>
                ))}
              </div>

              {/* Celdas del mes */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`blank-${idx}`}
                        className="min-h-[86px] sm:min-h-[104px] rounded-xl bg-slate-50/40 dark:bg-slate-950/30"
                      />
                    );
                  }

                  const cfg = dayConfigMap[cell.dateStr];
                  const acts = activitiesByDate[cell.dateStr] ?? [];
                  const { limit, isWorking, isCustom } = getEffectiveLimit(
                    cell.dateStr,
                    cell.isoWeekday
                  );
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedDate;
                  const isOverloaded = acts.length > limit;
                  const accentColor =
                    cfg?.color ??
                    (cfg ? DAY_TYPE_META[cfg.tipo_dia].defaultColor : undefined);

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`min-h-[86px] sm:min-h-[104px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition ${
                        isSelected
                          ? "ring-2 ring-accent border-accent bg-white dark:bg-slate-900 shadow-sm"
                          : !isWorking
                          ? "border-slate-200/70 dark:border-slate-800/70 bg-slate-100/70 dark:bg-slate-950/70 hover:border-slate-300"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      {/* Fila superior: número de día + cupo de actividades */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            isToday
                              ? "bf-accent-bg text-white"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {cell.day}
                        </span>

                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            isOverloaded
                              ? "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300"
                              : isCustom
                              ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                          title={`Actividades: ${acts.length} de ${limit} permitidas`}
                        >
                          {acts.length}/{limit}
                        </span>
                      </div>

                      {/* Etiqueta especial (Asueto, Día libre, CTE, etc.) */}
                      {cfg && cfg.tipo_dia !== "Normal" && (
                        <div
                          className="mt-1 truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white"
                          style={{ backgroundColor: accentColor }}
                          title={cfg.titulo ?? DAY_TYPE_META[cfg.tipo_dia].label}
                        >
                          {cfg.titulo || DAY_TYPE_META[cfg.tipo_dia].label}
                        </div>
                      )}

                      {/* Chips de actividades */}
                      <div className="mt-1 space-y-0.5">
                        {acts.slice(0, 2).map((act) => (
                          <div
                            key={act.id_actividad}
                            className="truncate rounded px-1 py-0.5 text-[10px] font-medium bf-accent-soft-bg bf-accent-text"
                            title={`${act.grupo_label} · ${act.materia_nombre}: ${act.nombre}`}
                          >
                            {act.nombre}
                          </div>
                        ))}
                        {acts.length > 2 && (
                          <div className="text-[9px] font-semibold text-slate-500 pl-1">
                            +{acts.length - 2} más
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Inspector lateral del día seleccionado */}
            <aside className="xl:col-span-4 space-y-4">
              {/* Editor de configuración del día */}
              <form
                onSubmit={handleSaveDay}
                className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider bf-accent-text capitalize">
                    {selectedDateFormatted}
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    Modificar este día
                  </h3>
                </div>

                {/* Tipo de día */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Tipo de día
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(DAY_TYPE_META) as DayType[]).map((t) => {
                      const active = dayType === t;
                      const meta = DAY_TYPE_META[t];
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => handleSelectDayType(t)}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                              : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: meta.defaultColor }}
                          />
                          <span className="truncate">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Título */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Motivo / Título
                  </label>
                  <input
                    type="text"
                    value={dayTitle}
                    onChange={(e) => setDayTitle(e.target.value)}
                    placeholder="Ej. Día de asueto, Día libre, CTE, Repaso..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                {/* Límite personalizado de actividades para este día */}
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/70 dark:bg-slate-950/50">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Actividades permitidas este día
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useCustomLimit}
                        onChange={(e) => setUseCustomLimit(e.target.checked)}
                      />
                      Personalizar
                    </label>
                  </div>

                  {useCustomLimit ? (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-500">
                        {customLimit === 0
                          ? "Sin actividades (0)"
                          : `Máximo ${customLimit} actividades`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCustomLimit((c) => Math.max(0, c - 1))
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-bold">
                          {customLimit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomLimit((c) => Math.min(20, c + 1))
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Usa tu regla base (
                      <strong>
                        {payload?.settings.actividades_por_dia_default ?? 3}{" "}
                        actividades/día
                      </strong>
                      ).
                    </p>
                  )}
                </div>

                {/* Color y escuela */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Color de etiqueta
                    </label>
                    <input
                      type="color"
                      value={dayColor}
                      onChange={(e) => setDayColor(e.target.value)}
                      className="h-9 w-full cursor-pointer rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Aplica a
                    </label>
                    <select
                      value={daySchoolScope}
                      onChange={(e) => setDaySchoolScope(e.target.value)}
                      className="h-9 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                    >
                      <option value="">Todas mis escuelas</option>
                      {payload?.escuelas.map((esc) => (
                        <option
                          key={esc.id_escuela}
                          value={String(esc.id_escuela)}
                        >
                          {esc.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={dayNotes}
                  onChange={(e) => setDayNotes(e.target.value)}
                  placeholder="Notas opcionales para este día..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs outline-none focus:ring-2 focus:ring-accent"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingDay}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bf-accent-bg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    {savingDay ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Guardar día
                  </button>

                  {selectedDayExisting && (
                    <button
                      type="button"
                      onClick={handleResetDay}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Restaurar día normal"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </form>

              {/* Actividades programadas en esta fecha */}
              <section className="bf-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Actividades del día ({selectedDayActivities.length}/
                      {selectedDayLimitInfo.limit})
                    </h3>
                  </div>

                  {payload &&
                    payload.asignaciones.length > 0 &&
                    payload.periodos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowQuickAct((p) => !p)}
                        className="inline-flex items-center gap-1 rounded-lg bf-accent-soft-bg bf-accent-text px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Programar
                      </button>
                    )}
                </div>

                {selectedDayActivities.length >= selectedDayLimitInfo.limit && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      {selectedDayLimitInfo.limit === 0
                        ? "Este día está marcado sin actividades (asueto, día libre o fin de semana)."
                        : `Ya alcanzaste el límite de ${selectedDayLimitInfo.limit} actividades para este día. Puedes ampliarlo arriba si lo necesitas.`}
                    </span>
                  </div>
                )}

                {showQuickAct && payload && (
                  <form
                    onSubmit={handleCreateQuickActivity}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={quickNombre}
                      onChange={(e) => setQuickNombre(e.target.value)}
                      placeholder="Nombre de la actividad"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={quickAsignacionId}
                      onChange={(e) =>
                        setQuickAsignacionId(Number(e.target.value))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    >
                      {payload.asignaciones.map((a) => (
                        <option key={a.id_asignacion} value={a.id_asignacion}>
                          {a.grupo_label} · {a.materia_nombre}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={quickPeriodoId}
                        onChange={(e) =>
                          setQuickPeriodoId(Number(e.target.value))
                        }
                        className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                      >
                        {payload.periodos.map((p) => (
                          <option key={p.id_periodo} value={p.id_periodo}>
                            {p.nombre}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={quickPorcentaje}
                        onChange={(e) => setQuickPorcentaje(e.target.value)}
                        title="Peso/Porcentaje"
                        placeholder="Peso"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowQuickAct(false)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingQuickAct}
                        className="rounded-lg bf-accent-bg px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Guardar
                      </button>
                    </div>
                  </form>
                )}

                {selectedDayActivities.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">
                    No hay actividades programadas en esta fecha.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedDayActivities.map((act) => (
                      <div
                        key={act.id_actividad}
                        className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {act.nombre}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {act.grupo_label} · {act.materia_nombre} ·{" "}
                            {act.periodo_nombre}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteActivity(act.id_actividad)}
                          className="rounded-lg p-1 text-slate-400 hover:text-red-600 shrink-0"
                          title="Eliminar actividad"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                  <Link
                    href="/modulos/calificaciones"
                    className="text-[11px] font-semibold bf-accent-text hover:underline"
                  >
                    Ir a la Sábana de Calificaciones →
                  </Link>
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
