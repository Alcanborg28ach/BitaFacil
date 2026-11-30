"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Database,
  GraduationCap,
  Loader2,
  Palette,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { useThemePreferences } from "@/core/theme/ThemeProvider";

interface HealthResponse {
  connected: boolean;
  configured: boolean;
  databaseName: string | null;
  schemaReady: boolean;
  message: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { refreshFromServer } = useThemePreferences();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [usuario, setUsuario] = useState("");
  const [correo, setCorreo] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint =
        tab === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        tab === "login"
          ? { identifier, password }
          : { nombre, apellido, usuario, correo: correo || undefined, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Ocurrió un error al autenticar.");
        return;
      }

      await refreshFromServer();
      router.push("/menu");
      router.refresh();
    } catch {
      setError("Error de red al intentar iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoAccess() {
    setError(null);
    setDemoLoading(true);
    try {
      const demoName = `${nombre} ${apellido}`.trim() || "Prof. Invitado";
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: demoName }),
      });
      if (!res.ok) {
        setError("No se pudo iniciar el Modo Demo.");
        return;
      }
      await refreshFromServer();
      router.push("/menu");
      router.refresh();
    } catch {
      setError("Error al iniciar Modo Demo.");
    } finally {
      setDemoLoading(false);
    }
  }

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
            Una plataforma modular diseñada para el trabajo diario en el aula:
            califica por trimestres, ajusta tu calendario escolar y personaliza
            los colores, iconos y vistas a tu gusto.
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

      {/* Panel derecho: formulario de acceso */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {tab === "login" ? "Bienvenido de vuelta" : "Crea tu cuenta docente"}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {tab === "login"
                ? "Inicia sesión con tu usuario o correo registrado en BitaFácil."
                : "Regístrate en la tabla profes de tu PostgreSQL (BitaFacil)."}
            </p>
          </div>

          {/* Selector de pestaña */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                tab === "login"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                tab === "register"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="nombre"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Nombre
                    </label>
                    <input
                      id="nombre"
                      type="text"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Ej. Alejandro"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="apellido"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Apellido
                    </label>
                    <input
                      id="apellido"
                      type="text"
                      required
                      value={apellido}
                      onChange={(e) => setApellido(e.target.value)}
                      placeholder="Ej. Candia"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="usuario"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Usuario
                  </label>
                  <input
                    id="usuario"
                    type="text"
                    required
                    minLength={3}
                    autoComplete="username"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    placeholder="Ej. profe.alejandro"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="correo"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Correo electrónico{" "}
                    <span className="text-xs text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="correo"
                    type="email"
                    autoComplete="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="maestro@escuela.edu"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="identifier"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Usuario o correo
                </label>
                <input
                  id="identifier"
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="profe.alejandro o maestro@escuela.edu"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={
                  tab === "login" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bf-accent-bg px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {tab === "login" ? "Entrar a BitaFácil" : "Crear cuenta y entrar"}
            </button>
          </form>

          {/* Separador + Modo Demo para probar antes de configurar DBeaver */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span
                className="px-2 text-slate-500 dark:text-slate-400"
                style={{ backgroundColor: "var(--bf-bg)" }}
              >
                ¿Aún no conectas tu PostgreSQL local?
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoAccess}
            disabled={demoLoading}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-60"
          >
            {demoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 bf-accent-text" />
            )}
            Explorar en Modo Demo (sin BD)
          </button>
        </div>
      </main>
    </div>
  );
}
