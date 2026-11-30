export type ModuleStatus = "active" | "next" | "planned";

export interface AppModuleDefinition {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  href: string;
  defaultIcon: string;
  defaultColor: string;
  defaultOrder: number;
  status: ModuleStatus;
  badgeLabel: string;
  /** Módulos del núcleo como Personalización no pueden ocultarse completamente */
  canHide: boolean;
}

/**
 * Registro central de módulos de BitaFácil.
 * Para agregar un módulo nuevo en el futuro, solo añade una entrada aquí
 * y crea su ruta en src/app/(dashboard)/modulos/<slug>/page.tsx.
 */
export const MODULE_REGISTRY: AppModuleDefinition[] = [
  {
    id: "grades",
    slug: "calificaciones",
    name: "Calificaciones",
    shortDescription:
      "Materias, actividades dinámicas definidas por el maestro y promedios por trimestre.",
    href: "/modulos/calificaciones",
    defaultIcon: "GraduationCap",
    defaultColor: "#4F46E5",
    defaultOrder: 1,
    status: "next",
    badgeLabel: "Módulo Principal · Fase 2",
    canHide: true,
  },
  {
    id: "calendar",
    slug: "calendario",
    name: "Calendario Escolar",
    shortDescription:
      "Configura días de asueto, días libres, CTE y cuántas actividades asignar por día.",
    href: "/modulos/calendario",
    defaultIcon: "CalendarDays",
    defaultColor: "#0EA5E9",
    defaultOrder: 2,
    status: "next",
    badgeLabel: "Fase 3",
    canHide: true,
  },
  {
    id: "groups",
    slug: "grupos",
    name: "Escuelas y Grupos",
    shortDescription:
      "Administra una o varias escuelas, salones, listas de alumnos y materias asignadas.",
    href: "/modulos/calificaciones#grupos",
    defaultIcon: "School",
    defaultColor: "#10B981",
    defaultOrder: 3,
    status: "planned",
    badgeLabel: "Integrado en Fase 2",
    canHide: true,
  },
  {
    id: "attendance",
    slug: "asistencia",
    name: "Pase de Lista",
    shortDescription:
      "Registro rápido de asistencias, retardos y justificantes diarios por grupo.",
    href: "/modulos/proximamente?modulo=asistencia",
    defaultIcon: "ClipboardCheck",
    defaultColor: "#F59E0B",
    defaultOrder: 4,
    status: "planned",
    badgeLabel: "Próximamente",
    canHide: true,
  },
  {
    id: "journal",
    slug: "bitacora",
    name: "Bitácora Diaria",
    shortDescription:
      "Anotaciones pedagógicas, incidencias de grupo y seguimiento rápido del día.",
    href: "/modulos/proximamente?modulo=bitacora",
    defaultIcon: "NotebookPen",
    defaultColor: "#EC4899",
    defaultOrder: 5,
    status: "planned",
    badgeLabel: "Próximamente",
    canHide: true,
  },
  {
    id: "customization",
    slug: "personalizacion",
    name: "Personalizar Vista",
    shortDescription:
      "Cambia colores globales, colores e iconos de cada módulo, modo oscuro y diseño del menú.",
    href: "/personalizacion",
    defaultIcon: "Palette",
    defaultColor: "#8B5CF6",
    defaultOrder: 6,
    status: "active",
    badgeLabel: "Activo",
    canHide: false,
  },
];
