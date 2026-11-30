import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/core/db/pool";

export async function GET() {
  const health = await checkDatabaseHealth();
  return NextResponse.json(health, { status: 200 });
}
