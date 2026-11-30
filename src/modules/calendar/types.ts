export type DayType =
  | "Normal"
  | "Asueto"
  | "DiaLibre"
  | "CTE"
  | "Examen"
  | "Especial";

export interface CalendarSettings {
  actividades_por_dia_default: number;
  dias_laborables: number[]; // 1=Lun ... 7=Dom
  inicio_semana: 0 | 1; // 0=Dom, 1=Lun
}

export interface CalendarDayConfig {
  id_dia: number;
  id_ciclo: number | null;
  id_escuela: number | null;
  fecha: string; // YYYY-MM-DD
  tipo_dia: DayType;
  titulo: string | null;
  notas: string | null;
  limite_actividades: number | null;
  color: string | null;
}

export interface CalendarActivityItem {
  id_actividad: number;
  id_asignacion: number;
  id_periodo: number;
  nombre: string;
  descripcion: string | null;
  porcentaje: number;
  fecha_programada: string | null;
  fecha_entrega: string | null;
  calificacion_maxima: number;
  materia_nombre: string;
  grupo_label: string;
  id_grupo: number;
  id_escuela: number;
  periodo_nombre: string;
}

export interface CalendarSchoolOption {
  id_escuela: number;
  nombre: string;
}

export interface CalendarPeriodOption {
  id_periodo: number;
  id_ciclo: number;
  nombre: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  activo: boolean;
}

export interface CalendarAssignmentOption {
  id_asignacion: number;
  id_grupo: number;
  id_ciclo: number;
  id_escuela: number;
  grupo_label: string;
  materia_nombre: string;
}

export interface CalendarPayload {
  month: string;
  settings: CalendarSettings;
  escuelas: CalendarSchoolOption[];
  periodos: CalendarPeriodOption[];
  asignaciones: CalendarAssignmentOption[];
  days: CalendarDayConfig[];
  activities: CalendarActivityItem[];
}

export const DAY_TYPE_META: Record<
  DayType,
  { label: string; defaultColor: string; defaultLimit: number | null }
> = {
  Normal: { label: "Día normal", defaultColor: "#4F46E5", defaultLimit: null },
  Asueto: { label: "Día de asueto", defaultColor: "#EF4444", defaultLimit: 0 },
  DiaLibre: { label: "Día libre", defaultColor: "#10B981", defaultLimit: 0 },
  CTE: { label: "Consejo Técnico", defaultColor: "#F59E0B", defaultLimit: 0 },
  Examen: { label: "Día de examen", defaultColor: "#8B5CF6", defaultLimit: 1 },
  Especial: {
    label: "Jornada especial",
    defaultColor: "#0EA5E9",
    defaultLimit: 4,
  },
};
