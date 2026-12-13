import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

interface Rule {
  /** max attempts in the window */
  limit: number;
  /** window length in seconds */
  windowSec: number;
  /** optional minimum seconds between two attempts */
  cooldownSec?: number;
}

export type RateLimitAction =
  | "login"
  | "login-ip"
  | "otp"
  | "otp-ip"
  | "otp-verify"
  | "reset"
  | "reset-ip"
  | "change-password";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/**
 * Database-backed rate limiter (works across serverless instances), using
 * SECURITY DEFINER functions so it only needs the public anon key.
 * Returns null when allowed, or a user-facing error message.
 */
export async function checkRateLimit(action: RateLimitAction, key: string, rule: Rule): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("rate_limit_status", { p_action: action, p_key: key, p_window_sec: rule.windowSec })
    .maybeSingle<{ attempts: number; last_at: string | null }>();

  if (error) {
    console.error("rate-limit lookup failed", error.message);
    return "Service temporarily unavailable. Please try again shortly.";
  }

  const attempts = data?.attempts ?? 0;
  if (rule.cooldownSec && data?.last_at) {
    const elapsed = (Date.now() - new Date(data.last_at).getTime()) / 1000;
    if (elapsed < rule.cooldownSec) {
      return `Please wait ${Math.ceil(rule.cooldownSec - elapsed)} seconds before trying again.`;
    }
  }
  if (attempts >= rule.limit) {
    const minutes = Math.ceil(rule.windowSec / 60);
    return `Too many attempts. Please try again in up to ${minutes} minutes.`;
  }
  return null;
}

export async function recordAttempt(action: RateLimitAction, key: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rate_limit_record", { p_action: action, p_key: key });
  if (error) console.error("rate-limit record failed", error.message);
}

/** Clears the signed-in user's own counter for `action` (login / otp-verify). */
export async function clearAttempts(
  action: "login" | "otp-verify",
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  await supabase.rpc("rate_limit_clear", { p_action: action });
}
