import { NextResponse } from "next/server";
import { runHealthChecks } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks = await runHealthChecks();
  // "Admin account" is advisory; everything else must pass.
  const ok = checks.filter((c) => c.name !== "Admin account").every((c) => c.ok);
  return NextResponse.json(
    { ok, checks, vercel: !!process.env.VERCEL, time: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
