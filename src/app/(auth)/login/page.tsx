import React from "react";
import { AuthLayoutShell } from "@/modules/auth/components/AuthLayoutShell";
import { LoginForm } from "@/modules/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayoutShell
      activeView="login"
      title="Bienvenido de vuelta"
      subtitle="Inicia sesión con tu correo electrónico o nombre de usuario."
    >
      <LoginForm />
    </AuthLayoutShell>
  );
}
