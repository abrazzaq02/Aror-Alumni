import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

interface Rule {
  /** max attempts in the window */
  limit: number;
  /** window length in seconds */
  windowSec: number;
  /** optional minimum seconds between two attempts */
  cooldownSec?: number;
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/**
 * Database-backed rate limiter (works across serverless instances).
 * Returns null when allowed, or a user-facing error message.
 */
export async function checkRateLimit(action: string, key: string, rule: Rule): Promise<string | null> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - rule.windowSec * 1000).toISOString();

  const { data, error } = await admin
    .from("auth_rate_limits")
    .select("created_at")
    .eq("action", action)
    .eq("key", key)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(rule.limit);

  if (error) {
    console.error("rate-limit lookup failed", error.message);
    return "Service temporarily unavailable. Please try again shortly.";
  }

  const rows = data ?? [];
  if (rule.cooldownSec && rows[0]) {
    const elapsed = (Date.now() - new Date(rows[0].created_at).getTime()) / 1000;
    if (elapsed < rule.cooldownSec) {
      return `Please wait ${Math.ceil(rule.cooldownSec - elapsed)} seconds before trying again.`;
    }
  }
  if (rows.length >= rule.limit) {
    const minutes = Math.ceil(rule.windowSec / 60);
    return `Too many attempts. Please try again in up to ${minutes} minutes.`;
  }
  return null;
}

export async function recordAttempt(action: string, key: string) {
  const admin = createAdminClient();
  await admin.from("auth_rate_limits").insert({ action, key });
  // opportunistic cleanup of entries older than a day
  if (Math.random() < 0.05) {
    await admin
      .from("auth_rate_limits")
      .delete()
      .lt("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  }
}

export async function clearAttempts(action: string, key: string) {
  const admin = createAdminClient();
  await admin.from("auth_rate_limits").delete().eq("action", action).eq("key", key);
}
