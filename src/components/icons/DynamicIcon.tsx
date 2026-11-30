"use client";

import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  Layers,
  NotebookPen,
  Palette,
  School,
  Sparkles,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";

export const ICON_MAP: Record<string, LucideIcon> = {
  GraduationCap,
  CalendarDays,
  School,
  ClipboardCheck,
  NotebookPen,
  Palette,
  BookOpen,
  Users,
  Calculator,
  Award,
  BarChart3,
  FileSpreadsheet,
  CheckSquare,
  Clock,
  FolderKanban,
  Layers,
  Bell,
  Star,
  Sparkles,
};

export interface IconOption {
  name: string;
  label: string;
}

export const AVAILABLE_ICONS: IconOption[] = [
  { name: "GraduationCap", label: "Birrete" },
  { name: "CalendarDays", label: "Calendario" },
  { name: "School", label: "Escuela" },
  { name: "BookOpen", label: "Libro" },
  { name: "Users", label: "Grupos" },
  { name: "ClipboardCheck", label: "Lista" },
  { name: "NotebookPen", label: "Bitácora" },
  { name: "Palette", label: "Paleta" },
  { name: "Calculator", label: "Matemáticas" },
  { name: "FileSpreadsheet", label: "Sábana" },
  { name: "Award", label: "Logros" },
  { name: "BarChart3", label: "Gráficas" },
  { name: "CheckSquare", label: "Tareas" },
  { name: "Clock", label: "Horario" },
  { name: "FolderKanban", label: "Proyectos" },
  { name: "Layers", label: "Módulos" },
  { name: "Bell", label: "Avisos" },
  { name: "Star", label: "Destacado" },
];

interface DynamicIconProps {
  name: string;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export function DynamicIcon({
  name,
  className = "h-5 w-5",
  color,
  strokeWidth = 2,
}: DynamicIconProps) {
  const IconComponent = ICON_MAP[name] ?? Sparkles;
  return (
    <IconComponent
      className={className}
      style={color ? { color } : undefined}
      strokeWidth={strokeWidth}
    />
  );
}
