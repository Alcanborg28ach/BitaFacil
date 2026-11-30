import { NextResponse } from "next/server";
import { setSessionCookie } from "@/core/auth/session";

export async function POST(request: Request) {
  let displayName = "Prof. Invitado";
  try {
    const body = (await request.json()) as { fullName?: string };
    if (body.fullName?.trim()) {
      displayName = body.fullName.trim().slice(0, 60);
    }
  } catch {
    // Cuerpo opcional
  }

  await setSessionCookie({
    id: "demo-teacher-local",
    email: "demo@bitafacil.local",
    fullName: displayName,
    role: "teacher",
    mode: "demo",
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: "demo-teacher-local",
      email: "demo@bitafacil.local",
      fullName: displayName,
      role: "teacher",
      mode: "demo",
    },
  });
}
