import { env } from "@/lib/env";

/**
 * Deployment configuration checks. Only variable NAMES are ever reported,
 * never their values.
 */
export const REQUIRED_ENV = [
  { name: "NEXT_PUBLIC_SUPABASE_URL", value: env.supabaseUrl, where: "Supabase → Connect button (top bar) or Project Settings → Data API → Project URL" },
  { name: "NEXT_PUBLIC_SUPABASE_ANON_KEY", value: env.supabaseAnonKey, where: "Supabase → Project Settings → API Keys → Publishable key (or legacy anon key)" },
] as const;

/** Optional: not needed to run the app; never expose it as NEXT_PUBLIC_. */
export const OPTIONAL_ENV = [
  { name: "NEXT_PUBLIC_SITE_URL", where: "Your public site URL, e.g. https://aror-alumni.vercel.app (auto-detected if omitted)" },
] as const;

export function missingEnv() {
  return REQUIRED_ENV.filter((v) => !v.value || !v.value.trim()).map((v) => v.name);
}

export function invalidEnv() {
  const problems: string[] = [];
  const url = env.supabaseUrl;
  if (url) {
    try {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol)) problems.push("NEXT_PUBLIC_SUPABASE_URL must start with https://");
      if (u.pathname !== "/" && u.pathname !== "") problems.push("NEXT_PUBLIC_SUPABASE_URL must be the bare project URL (no /rest/v1 or other path)");
    } catch {
      problems.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL (expected https://<ref>.supabase.co)");
    }
  }
  const anon = env.supabaseAnonKey;
  if (anon && /service_role/.test(decodeJwtRole(anon))) problems.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is the service_role key — use the anon/publishable key here");
  if (anon?.startsWith("sb_secret_")) problems.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is a SECRET key — use the anon/publishable key here");
  return problems;
}

export function isConfigured() {
  return missingEnv().length === 0 && invalidEnv().length === 0;
}

function decodeJwtRole(key: string) {
  const part = key.split(".")[1];
  if (!part) return "";
  try {
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.role === "string" ? json.role : "";
  } catch {
    return "";
  }
}
