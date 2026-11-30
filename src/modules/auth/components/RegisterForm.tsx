"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { useThemePreferences } from "@/core/theme/ThemeProvider";

export function RegisterForm() {
  const router = useRouter();
  const { refreshFromServer } = useThemePreferences();

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [usuario, setUsuario] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          apellido,
          usuario,
          correo,
          password,
          confirmPassword,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "No se pudo completar el registro.");
        return;
      }

      await refreshFromServer();
      router.push("/menu");
      router.refresh();
    } catch {
      setError("Error de red al intentar crear la cuenta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="reg-nombre"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nombre
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-nombre"
                type="text"
                required
                minLength={2}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Alejandro"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-apellido"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Apellido
            </label>
            <input
              id="reg-apellido"
              type="text"
              required
              minLength={2}
              value={apellido}
              onChange={(e) => setApellido(e.target.value)}
              placeholder="Ej. Candia"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-usuario"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nombre de usuario
          </label>
          <div className="relative">
            <AtSign className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="reg-usuario"
              type="text"
              required
              minLength={3}
              maxLength={40}
              autoComplete="username"
              value={usuario}
              onChange={(e) =>
                setUsuario(e.target.value.replace(/\s+/g, "").toLowerCase())
              }
              placeholder="profe.alejandro"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Sin espacios. Podrás iniciar sesión con este usuario o con tu correo.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-correo"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Correo electrónico
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="reg-correo"
              type="email"
              required
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="maestro@escuela.edu"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-password"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Contraseña
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-10 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-confirm-password"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Confirmar contraseña
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="reg-confirm-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repite tu contraseña"
              className={`w-full rounded-xl border bg-white dark:bg-slate-900 pl-10 pr-10 py-2.5 text-sm outline-none focus:ring-2 ${
                passwordsMismatch
                  ? "border-red-400 focus:ring-red-400"
                  : "border-slate-300 dark:border-slate-700 focus:ring-accent"
              }`}
            />
            {passwordsMatch && (
              <CheckCircle2 className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-500" />
            )}
          </div>
          {passwordsMismatch && (
            <p className="text-[11px] text-red-600 dark:text-red-400">
              Las contraseñas todavía no coinciden.
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || passwordsMismatch}
          className="w-full flex items-center justify-center gap-2 rounded-xl bf-accent-bg px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Crear cuenta docente
        </button>
      </form>

      <p className="text-center text-xs text-slate-600 dark:text-slate-400">
        ¿Ya tienes cuenta en BitaFácil?{" "}
        <Link
          href="/login"
          className="font-semibold bf-accent-text hover:underline"
        >
          Inicia sesión aquí
        </Link>
      </p>
    </div>
  );
}
