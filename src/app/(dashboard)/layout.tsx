import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/core/auth/session";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <DashboardShell
      user={{
        id: session.id,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
        mode: session.mode,
      }}
    >
      {children}
    </DashboardShell>
  );
}
