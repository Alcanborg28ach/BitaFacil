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
  /** Módulos del núcleo que no pueden ocultarse completamente */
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
      "Materias, actividades dinámicas, cierre de trimestre y promedios con semáforo SEP.",
    href: "/modulos/calificaciones",
    defaultIcon: "GraduationCap",
    defaultColor: "#4F46E5",
    defaultOrder: 1,
    status: "active",
    badgeLabel: "Activo",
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
    status: "active",
    badgeLabel: "Activo",
    canHide: true,
  },
  {
    id: "analytics",
    slug: "graficas",
    name: "Gráficas y Resultados",
    shortDescription:
      "Gráficas generales y por campo (materia) con filtros por ciclo, trimestre y mes.",
    href: "/modulos/graficas",
    defaultIcon: "BarChart3",
    defaultColor: "#10B981",
    defaultOrder: 3,
    status: "active",
    badgeLabel: "Activo",
    canHide: true,
  },
  {
    id: "sisat",
    slug: "sisat",
    name: "Área de SisAT",
    shortDescription:
      "Lectura, producción de textos y cálculo mental por momentos, FODA y gráficas.",
    href: "/modulos/sisat",
    defaultIcon: "Award",
    defaultColor: "#8B5CF6",
    defaultOrder: 4,
    status: "active",
    badgeLabel: "Activo",
    canHide: true,
  },
  {
    id: "groups",
    slug: "grupos",
    name: "Escuelas y Grupos",
    shortDescription:
      "Administra una o varias escuelas, salones, listas alfabéticas de alumnos y materias.",
    href: "/modulos/calificaciones?tab=grupos",
    defaultIcon: "School",
    defaultColor: "#F59E0B",
    defaultOrder: 5,
    status: "active",
    badgeLabel: "Activo",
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
    defaultOrder: 6,
    status: "planned",
    badgeLabel: "Próximamente",
    canHide: true,
  },
];
