"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Database,
  LayoutGrid,
  LogOut,
  Moon,
  Palette,
  Sparkles,
  Sun,
} from "lucide-react";
import { useThemePreferences } from "@/core/theme/ThemeProvider";

export interface ShellUser {
  id: string;
  email: string;
  fullName: string;
  role: "teacher" | "admin";
  mode: "postgres" | "demo";
}

interface DashboardShellProps {
  user: ShellUser;
  children: React.ReactNode;
}

export function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDark, updatePreferences } = useThemePreferences();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function toggleDarkMode() {
    updatePreferences({ themeMode: isDark ? "light" : "dark" });
  }

  const initials = user.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Marca + Navegación rápida */}
          <div className="flex items-center gap-6">
            <Link href="/menu" className="flex items-center gap-2.5 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bf-accent-bg text-white shadow-sm transition group-hover:scale-105">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                  BitaFácil
                </span>
                <span className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400">
                  Espacio docente
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <Link
                href="/menu"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  pathname === "/menu"
                    ? "bf-accent-soft-bg bf-accent-text"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
                Módulos
              </Link>
              <Link
                href="/personalizacion"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  pathname.startsWith("/personalizacion")
                    ? "bf-accent-soft-bg bf-accent-text"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Palette className="h-4 w-4" />
                Personalizar
              </Link>
            </nav>
          </div>

          {/* Acciones derechas */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Indicador de origen de datos */}
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
                user.mode === "postgres"
                  ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
              }`}
              title={
                user.mode === "postgres"
                  ? "Conectado a tu base de datos PostgreSQL"
                  : "Sesión local de vista previa sin PostgreSQL"
              }
            >
              {user.mode === "postgres" ? (
                <>
                  <Database className="h-3.5 w-3.5" />
                  PostgreSQL
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Modo Demo
                </>
              )}
            </span>

            {/* Botón rápido de modo claro/oscuro */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              aria-label="Cambiar tema claro u oscuro"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Enlace móvil a personalización */}
            <Link
              href="/personalizacion"
              className="md:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
              aria-label="Personalizar vista"
            >
              <Palette className="h-4 w-4" />
            </Link>

            {/* Perfil del docente */}
            <div className="flex items-center gap-2 pl-1">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bf-accent-soft-bg bf-accent-text text-xs font-bold">
                {initials || "BF"}
              </div>
              <div className="hidden lg:block leading-tight">
                <p className="text-xs font-semibold text-slate-900 dark:text-white max-w-[140px] truncate">
                  {user.fullName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[140px] truncate">
                  {user.email}
                </p>
              </div>
            </div>

            {/* Cerrar sesión */}
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  );
}
