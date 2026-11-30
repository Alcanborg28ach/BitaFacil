import React, { Suspense } from "react";
import { GradesWorkspace } from "@/modules/grades/components/GradesWorkspace";

export default function CalificacionesModulePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-slate-500">
          Cargando módulo de calificaciones...
        </div>
      }
    >
      <GradesWorkspace />
    </Suspense>
  );
}
