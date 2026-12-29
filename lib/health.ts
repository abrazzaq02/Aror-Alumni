import "server-only";
import { createClient } from "@supabase/supabase-js";
import { invalidEnv, missingEnv } from "@/lib/config";
import { env } from "@/lib/env";

export interface HealthCheck {
  name: string;
  ok: boolean;
  detail: string;
}

const REQUESTS_FILE = "supabase/migrations/20261229000000_message_requests.sql";
const PROFILES_FILE = "supabase/migrations/20261228120000_open_student_profiles.sql";
const UPDATE_FILE = "supabase/migrations/20261228000000_student_platform.sql";
const SCHEMA_FILE = "supabase/migrations/20261212000000_aror_alumni_schema.sql";

/** Diagnoses a deployment using only the public key. Never returns secret values. */
export async function runHealthChecks(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];
  const missing = missingEnv();
  const invalid = invalidEnv();
  checks.push({
    name: "Environment variables",
    ok: missing.length === 0 && invalid.length === 0,
    detail: missing.length
      ? `Missing: ${missing.join(", ")}${process.env.VERCEL_ENV ? ` (add them for the ${process.env.VERCEL_ENV} environment, then redeploy)` : ""}`
      : invalid.length
        ? invalid.join("; ")
        : "All required variables are set",
  });
  if (missing.length || invalid.length) return checks;

  const url = env.supabaseUrl!;
  const anon = env.supabaseAnonKey!;

  try {
    const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    checks.push({
      name: "Supabase reachable",
      ok: res.ok,
      detail: res.ok
        ? "Auth service responded"
        : res.status === 401 || res.status === 403
          ? "The anon / publishable key was rejected — copy it again from the same Supabase project as the URL"
          : `HTTP ${res.status} — check NEXT_PUBLIC_SUPABASE_URL`,
    });
    if (!res.ok) return checks;
  } catch (e) {
    checks.push({ name: "Supabase reachable", ok: false, detail: `Cannot reach ${new URL(url).host}: ${e instanceof Error ? e.message : "network error"}` });
    return checks;
  }

  const supabase = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error, status } = await supabase.rpc("app_health");
  if (error || !data) {
    const msg = error?.message ?? "";
    const noSchema = error?.code === "PGRST202" || error?.code === "42883" || status === 404 || /could not find|does not exist|schema cache/i.test(msg);
    checks.push({
      name: "Database schema",
      ok: false,
      detail: noSchema ? `Not installed — run ${SCHEMA_FILE} in the Supabase SQL Editor` : msg || `HTTP ${status}`,
    });
    return checks;
  }

  const h = data as { batches: number; admins: number; avatars_bucket: boolean; platform?: boolean; open_profiles?: boolean; message_requests?: boolean; graduation_job?: boolean };
  checks.push({
    name: "Database schema",
    ok: !!h.platform && !!h.open_profiles && !!h.message_requests,
    detail: h.platform && h.open_profiles && h.message_requests ? `Schema installed (${h.batches} batches)` : `Update needed — run ${!h.platform ? UPDATE_FILE : !h.open_profiles ? PROFILES_FILE : REQUESTS_FILE} in the Supabase SQL Editor`,
  });
  if (h.platform)
    checks.push({
      name: "Daily graduation job",
      ok: !!h.graduation_job,
      detail: h.graduation_job ? "Scheduled inside the database" : `Not scheduled — enable the pg_cron extension, then run ${UPDATE_FILE} again`,
    });
  checks.push({
    name: "Avatar storage bucket",
    ok: h.avatars_bucket,
    detail: h.avatars_bucket ? "Bucket 'avatars' exists" : "Bucket 'avatars' missing — re-run the schema SQL (storage section)",
  });
  checks.push({
    name: "Admin account",
    ok: h.admins > 0,
    detail: h.admins > 0 ? `${h.admins} admin(s) configured` : "No admin yet — register, then run the 'first admin' SQL from the README",
  });
  return checks;
}
