"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Database,
  GraduationCap,
  Palette,
} from "lucide-react";

interface HealthResponse {
  connected: boolean;
  configured: boolean;
  databaseName: string | null;
  schemaReady: boolean;
  message: string;
}

interface AuthLayoutShellProps {
  activeView: "login" | "register";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthLayoutShell({
  activeView,
  title,
  subtitle,
  children,
}: AuthLayoutShellProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: HealthResponse) => {
        if (mounted) setHealth(data);
      })
      .catch(() => {
        if (mounted) {
          setHealth({
            connected: false,
            configured: false,
            databaseName: null,
            schemaReady: false,
            message: "No se pudo consultar el estado de PostgreSQL.",
          });
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Panel izquierdo: presentación de BitaFácil */}
      <aside className="relative lg:w-1/2 flex flex-col justify-between p-8 sm:p-12 text-white overflow-hidden bf-accent-bg">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #ffffff 0%, transparent 45%), radial-gradient(circle at 80% 80%, #000000 0%, transparent 50%)",
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm border border-white/25">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight">BitaFácil</span>
            <p className="text-xs text-white/80">
              Bitácora modular para maestros
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 space-y-6 max-w-lg">
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight">
            Organiza tus clases, calificaciones y calendario a tu manera.
          </h1>
          <p className="text-white/85 text-sm sm:text-base leading-relaxed">
            Cada maestro cuenta con su propio espacio privado: registra tus
            escuelas, grupos, trimestres, actividades y personaliza la interfaz
            a tu gusto.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 p-3.5">
              <GraduationCap className="h-5 w-5 mb-2" />
              <p className="font-semibold text-sm">Calificaciones</p>
              <p className="text-xs text-white/80 mt-0.5">
                Materias, actividades libres y trimestres
              </p>
            </div>
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 p-3.5">
              <CalendarDays className="h-5 w-5 mb-2" />
              <p className="font-semibold text-sm">Calendario</p>
              <p className="text-xs text-white/80 mt-0.5">
                Asuetos, días libres y carga diaria
              </p>
            </div>
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 p-3.5">
              <Palette className="h-5 w-5 mb-2" />
              <p className="font-semibold text-sm">A tu estilo</p>
              <p className="text-xs text-white/80 mt-0.5">
                Colores, iconos y vistas editables
              </p>
            </div>
          </div>
        </div>

        {/* Estado en vivo de PostgreSQL */}
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 rounded-xl bg-black/20 backdrop-blur-sm border border-white/15 px-4 py-2.5 text-xs">
            <Database className="h-4 w-4 shrink-0" />
            {health ? (
              <span className="flex items-center gap-2">
                {health.connected && health.schemaReady ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-300 shrink-0" />
                )}
                <span>{health.message}</span>
              </span>
            ) : (
              <span>Verificando conexión a PostgreSQL (BitaFacil)...</span>
            )}
          </div>
        </div>
      </aside>

      {/* Panel derecho: formulario modular */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          </div>

          {/* Navegación por ruta entre /login y /registro */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
            <Link
              href="/login"
              className={`rounded-lg py-2 text-center text-sm font-semibold transition ${
                activeView === "login"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Iniciar sesión
            </Link>
            <Link
              href="/registro"
              className={`rounded-lg py-2 text-center text-sm font-semibold transition ${
                activeView === "register"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Registrarse
            </Link>
          </div>

          {children}
        </div>
      </main>
    </div>
  );
}
