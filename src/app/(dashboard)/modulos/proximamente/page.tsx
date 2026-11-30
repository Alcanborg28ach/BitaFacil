import React from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

export default async function ProximamentePage({
  searchParams,
}: {
  searchParams: Promise<{ modulo?: string }>;
}) {
  const { modulo } = await searchParams;
  const label = modulo ? modulo.charAt(0).toUpperCase() + modulo.slice(1) : "Módulo";

  return (
    <div className="max-w-xl mx-auto py-12 text-center space-y-5">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bf-accent-soft-bg bf-accent-text">
        <Sparkles className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
        {label} — Próximamente
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Gracias a la arquitectura modular de BitaFácil, podrás activar y
        desarrollar este módulo en una fase posterior sin modificar los módulos
        existentes.
      </p>
      <Link
        href="/menu"
        className="inline-flex items-center gap-2 rounded-xl bf-accent-bg px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al menú de módulos
      </Link>
    </div>
  );
}
