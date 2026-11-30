import React from "react";
import { AuthLayoutShell } from "@/modules/auth/components/AuthLayoutShell";
import { RegisterForm } from "@/modules/auth/components/RegisterForm";

export default function RegistroPage() {
  return (
    <AuthLayoutShell
      activeView="register"
      title="Crea tu cuenta docente"
      subtitle="Registra tu usuario y correo para entrar con cualquiera de los dos."
    >
      <RegisterForm />
    </AuthLayoutShell>
  );
}
