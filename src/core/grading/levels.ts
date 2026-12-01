export type PerformanceLevelKey = "esperado" | "desarrollo" | "apoyo";

export interface PerformanceLevelInfo {
  key: PerformanceLevelKey;
  label: string;
  rangeLabel: string;
  colorHex: string;
  badgeClass: string;
  barClass: string;
  textClass: string;
}

export const PERFORMANCE_LEVELS: Record<
  PerformanceLevelKey,
  PerformanceLevelInfo
> = {
  esperado: {
    key: "esperado",
    label: "Nivel esperado",
    rangeLabel: "10 - 9",
    colorHex: "#10B981",
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
    barClass: "bg-emerald-500",
    textClass: "text-emerald-600 dark:text-emerald-400",
  },
  desarrollo: {
    key: "desarrollo",
    label: "En desarrollo",
    rangeLabel: "8 - 7",
    colorHex: "#F97316",
    badgeClass:
      "bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300",
    barClass: "bg-orange-500",
    textClass: "text-orange-600 dark:text-orange-400",
  },
  apoyo: {
    key: "apoyo",
    label: "Requiere apoyo",
    rangeLabel: "6 - 5",
    colorHex: "#EF4444",
    badgeClass:
      "bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300",
    barClass: "bg-red-500",
    textClass: "text-red-600 dark:text-red-400",
  },
};

/**
 * Clasificación oficial de desempeño en escala 0-10:
 * - Verde:   9.0 a 10.0  -> Nivel esperado
 * - Naranja: 7.0 a 8.99  -> En desarrollo
 * - Rojo:    <= 6.99     -> Requiere apoyo
 */
export function getPerformanceLevel(
  score: number | null | undefined
): PerformanceLevelInfo | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  if (score >= 9) return PERFORMANCE_LEVELS.esperado;
  if (score >= 7) return PERFORMANCE_LEVELS.desarrollo;
  return PERFORMANCE_LEVELS.apoyo;
}

export function getScoreBadgeClass(score: number | null | undefined): string {
  const level = getPerformanceLevel(score);
  if (!level) {
    return "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400";
  }
  return level.badgeClass;
}
