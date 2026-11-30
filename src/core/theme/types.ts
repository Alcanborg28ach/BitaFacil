export type ThemeMode = "light" | "dark" | "system";
export type IconColorMode = "custom" | "accent" | "monochrome";
export type MenuLayout = "grid" | "list" | "compact";
export type CardRadius = "sharp" | "rounded" | "pill";

export interface ModuleCustomizationItem {
  color?: string;
  icon?: string;
  order?: number;
  visible?: boolean;
}

export type ModuleCustomizationMap = Record<string, ModuleCustomizationItem>;

export interface UserPreferences {
  themeMode: ThemeMode;
  accentColor: string;
  surfaceTint: string;
  iconColorMode: IconColorMode;
  menuLayout: MenuLayout;
  cardRadius: CardRadius;
  moduleCustomization: ModuleCustomizationMap;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  themeMode: "light",
  accentColor: "#4F46E5",
  surfaceTint: "slate",
  iconColorMode: "custom",
  menuLayout: "grid",
  cardRadius: "rounded",
  moduleCustomization: {},
};

export interface ColorPreset {
  name: string;
  hex: string;
}

export const ACCENT_PRESETS: ColorPreset[] = [
  { name: "Índigo", hex: "#4F46E5" },
  { name: "Azul Cielo", hex: "#0EA5E9" },
  { name: "Esmeralda", hex: "#10B981" },
  { name: "Violeta", hex: "#8B5CF6" },
  { name: "Rosa", hex: "#EC4899" },
  { name: "Ámbar", hex: "#F59E0B" },
  { name: "Coral", hex: "#EF4444" },
  { name: "Turquesa", hex: "#14B8A6" },
];

export const SURFACE_TINTS = [
  { id: "slate", name: "Neutro", lightBg: "#F8FAFC", darkBg: "#0F172A" },
  { id: "warm", name: "Cálido", lightBg: "#FAF8F5", darkBg: "#171412" },
  { id: "mint", name: "Menta suave", lightBg: "#F2FBF7", darkBg: "#0C1814" },
  { id: "sky", name: "Cielo suave", lightBg: "#F2F8FD", darkBg: "#0C1524" },
] as const;
