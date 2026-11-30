"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_PREFERENCES,
  SURFACE_TINTS,
  type ModuleCustomizationItem,
  type UserPreferences,
} from "./types";
import { MODULE_REGISTRY, type AppModuleDefinition } from "@/modules/registry";

const LOCAL_STORAGE_KEY = "bitafacil_preferences_v1";

export interface ResolvedModule extends AppModuleDefinition {
  resolvedIcon: string;
  resolvedColor: string;
  resolvedOrder: number;
  resolvedVisible: boolean;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface ThemeContextValue {
  preferences: UserPreferences;
  resolvedModules: ResolvedModule[];
  isDark: boolean;
  saveStatus: SaveStatus;
  storageMode: "postgres" | "local";
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  updateModuleCustomization: (
    moduleId: string,
    patch: Partial<ModuleCustomizationItem>
  ) => void;
  moveModuleOrder: (moduleId: string, direction: "up" | "down") => void;
  resetPreferences: () => void;
  refreshFromServer: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function hexToSoftRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(79, 70, 229, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getCardRadiusPx(radius: UserPreferences["cardRadius"]): string {
  switch (radius) {
    case "sharp":
      return "8px";
    case "pill":
      return "26px";
    default:
      return "16px";
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [isDark, setIsDark] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [storageMode, setStorageMode] = useState<"postgres" | "local">("local");
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);

  // 1. Carga inmediata desde localStorage para evitar parpadeo visual
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserPreferences>;
        setPreferences((prev) => ({
          ...prev,
          ...parsed,
          moduleCustomization: {
            ...prev.moduleCustomization,
            ...(parsed.moduleCustomization ?? {}),
          },
        }));
      }
    } catch {
      // Ignora datos corruptos en localStorage
    }
    initializedRef.current = true;
  }, []);

  // 2. Sincroniza con el servidor (/api/preferences) si hay sesión activa
  const refreshFromServer = useCallback(async () => {
    try {
      const res = await fetch("/api/preferences", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        source: "postgres" | "local" | "fallback";
        preferences: UserPreferences;
      };

      if (data.source === "postgres") {
        setStorageMode("postgres");
        setPreferences(data.preferences);
        window.localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify(data.preferences)
        );
      } else {
        setStorageMode("local");
      }
    } catch {
      // Sin sesión o sin conexión al backend
    }
  }, []);

  useEffect(() => {
    void refreshFromServer();
  }, [refreshFromServer]);

  // 3. Aplica variables CSS y modo oscuro al documento HTML
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const darkActive =
        preferences.themeMode === "dark" ||
        (preferences.themeMode === "system" && mediaQuery.matches);

      setIsDark(darkActive);
      root.classList.toggle("dark", darkActive);

      const tint =
        SURFACE_TINTS.find((t) => t.id === preferences.surfaceTint) ??
        SURFACE_TINTS[0];

      root.style.setProperty("--bf-accent", preferences.accentColor);
      root.style.setProperty(
        "--bf-accent-soft",
        hexToSoftRgba(preferences.accentColor, darkActive ? 0.2 : 0.12)
      );
      root.style.setProperty(
        "--bf-bg",
        darkActive ? tint.darkBg : tint.lightBg
      );
      root.style.setProperty(
        "--bf-radius",
        getCardRadiusPx(preferences.cardRadius)
      );
    };

    applyTheme();
    mediaQuery.addEventListener("change", applyTheme);
    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, [preferences]);

  // Persiste cambios en localStorage y (con debounce) en PostgreSQL
  const persistPreferences = useCallback((next: UserPreferences) => {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignora error de cuota
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    setSaveStatus("saving");
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            storage: "postgres" | "local";
          };
          setStorageMode(data.storage);
          setSaveStatus("saved");
        } else if (res.status === 401) {
          setStorageMode("local");
          setSaveStatus("saved");
        } else {
          setSaveStatus("error");
        }
      } catch {
        setSaveStatus("saved");
      }
    }, 350);
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next: UserPreferences = {
          ...prev,
          ...patch,
          moduleCustomization:
            patch.moduleCustomization ?? prev.moduleCustomization,
        };
        if (initializedRef.current) {
          persistPreferences(next);
        }
        return next;
      });
    },
    [persistPreferences]
  );

  const updateModuleCustomization = useCallback(
    (moduleId: string, patch: Partial<ModuleCustomizationItem>) => {
      setPreferences((prev) => {
        const current = prev.moduleCustomization[moduleId] ?? {};
        const next: UserPreferences = {
          ...prev,
          moduleCustomization: {
            ...prev.moduleCustomization,
            [moduleId]: {
              ...current,
              ...patch,
            },
          },
        };
        persistPreferences(next);
        return next;
      });
    },
    [persistPreferences]
  );

  const resolvedModules = useMemo<ResolvedModule[]>(() => {
    return MODULE_REGISTRY.map((mod) => {
      const custom = preferences.moduleCustomization[mod.id] ?? {};
      const baseColor = custom.color ?? mod.defaultColor;

      let resolvedColor = baseColor;
      if (preferences.iconColorMode === "accent") {
        resolvedColor = preferences.accentColor;
      } else if (preferences.iconColorMode === "monochrome") {
        resolvedColor = isDark ? "#E2E8F0" : "#334155";
      }

      return {
        ...mod,
        resolvedIcon: custom.icon ?? mod.defaultIcon,
        resolvedColor,
        resolvedOrder: custom.order ?? mod.defaultOrder,
        resolvedVisible: mod.canHide ? (custom.visible ?? true) : true,
      };
    }).sort((a, b) => a.resolvedOrder - b.resolvedOrder);
  }, [preferences, isDark]);

  const moveModuleOrder = useCallback(
    (moduleId: string, direction: "up" | "down") => {
      setPreferences((prev) => {
        const ordered = MODULE_REGISTRY.map((mod) => ({
          id: mod.id,
          order: prev.moduleCustomization[mod.id]?.order ?? mod.defaultOrder,
        })).sort((a, b) => a.order - b.order);

        const idx = ordered.findIndex((item) => item.id === moduleId);
        if (idx === -1) return prev;
        const swapIdx = direction === "up" ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= ordered.length) return prev;

        const nextList = [...ordered];
        const temp = nextList[idx];
        nextList[idx] = nextList[swapIdx];
        nextList[swapIdx] = temp;

        const nextCustomization = { ...prev.moduleCustomization };
        nextList.forEach((item, position) => {
          nextCustomization[item.id] = {
            ...(nextCustomization[item.id] ?? {}),
            order: position + 1,
          };
        });

        const next: UserPreferences = {
          ...prev,
          moduleCustomization: nextCustomization,
        };
        persistPreferences(next);
        return next;
      });
    },
    [persistPreferences]
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    persistPreferences(DEFAULT_PREFERENCES);
  }, [persistPreferences]);

  return (
    <ThemeContext.Provider
      value={{
        preferences,
        resolvedModules,
        isDark,
        saveStatus,
        storageMode,
        updatePreferences,
        updateModuleCustomization,
        moveModuleOrder,
        resetPreferences,
        refreshFromServer,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemePreferences(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemePreferences debe usarse dentro de ThemeProvider");
  }
  return ctx;
}
