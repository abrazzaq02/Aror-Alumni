import "server-only";
import { createClient } from "@supabase/supabase-js";
import { invalidEnv, missingEnv } from "@/lib/config";

export interface HealthCheck {
  name: string;
  ok: boolean;
  detail: string;
}

/** Diagnoses a deployment. Never returns secret values. */
export async function runHealthChecks(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];
  const missing = missingEnv();
  const invalid = invalidEnv();
  checks.push({
    name: "Environment variables",
    ok: missing.length === 0 && invalid.length === 0,
    detail: missing.length ? `Missing: ${missing.join(", ")}` : invalid.length ? invalid.join("; ") : "All required variables are set",
  });
  if (missing.length || invalid.length) return checks;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  try {
    const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    checks.push({
      name: "Supabase reachable (anon key)",
      ok: res.ok,
      detail: res.ok ? "Auth service responded" : `HTTP ${res.status} — check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY`,
    });
    if (!res.ok) return checks;
  } catch (e) {
    checks.push({ name: "Supabase reachable (anon key)", ok: false, detail: `Cannot reach ${new URL(url).host}: ${e instanceof Error ? e.message : "network error"}` });
    return checks;
  }

  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });

  // A real (non-HEAD) query, so errors come back with a code and message.
  const { data: batchRows, error: batchErr, status } = await admin.from("batches").select("id").limit(100);
  const count = batchRows?.length ?? 0;
  if (batchErr) {
    const msg = batchErr.message ?? "";
    const noSchema = batchErr.code === "42P01" || batchErr.code === "PGRST205" || status === 404 || /does not exist|schema cache|could not find/i.test(msg);
    const badKey = status === 401 || status === 403 || /invalid api key|jwt|unauthorized|secret/i.test(msg);
    checks.push({
      name: "Database schema",
      ok: false,
      detail: noSchema
        ? "Tables not found — run supabase/migrations/20261212000000_aror_alumni_schema.sql in the Supabase SQL editor"
        : badKey
          ? "SUPABASE_SERVICE_ROLE_KEY was rejected — copy the service_role / secret key from the same project"
          : msg || `HTTP ${status}`,
    });
    return checks;
  }
  checks.push({ name: "Database schema", ok: true, detail: `Schema installed (${count} batches)` });

  const { error: rlErr } = await admin.from("auth_rate_limits").select("id").limit(1);
  checks.push({
    name: "Service role key",
    ok: !rlErr,
    detail: rlErr ? `Service key cannot access server tables: ${rlErr.message}` : "Server-side key works",
  });

  const { data: bucket, error: bucketErr } = await admin.storage.getBucket("avatars");
  checks.push({
    name: "Avatar storage bucket",
    ok: !!bucket && !bucketErr,
    detail: bucket ? "Bucket 'avatars' exists" : "Bucket 'avatars' missing — re-run the schema SQL (storage section)",
  });

  const { data: adminRows } = await admin.from("admin_roles").select("id").limit(50);
  const admins = adminRows?.length ?? 0;
  checks.push({
    name: "Admin account",
    ok: admins > 0,
    detail: admins > 0 ? `${admins} admin(s) configured` : "No admin yet — register, then run the 'first admin' SQL from the README",
  });

  return checks;
}
