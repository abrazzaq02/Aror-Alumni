/**
 * Deployment configuration checks. Only variable NAMES are ever reported,
 * never their values.
 */
export const REQUIRED_ENV = [
  { name: "NEXT_PUBLIC_SUPABASE_URL", value: process.env.NEXT_PUBLIC_SUPABASE_URL, where: "Supabase → Project Settings → API → Project URL" },
  { name: "NEXT_PUBLIC_SUPABASE_ANON_KEY", value: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, where: "Supabase → Project Settings → API → anon / publishable key" },
  { name: "SUPABASE_SERVICE_ROLE_KEY", value: process.env.SUPABASE_SERVICE_ROLE_KEY, where: "Supabase → Project Settings → API → service_role / secret key" },
] as const;

export function missingEnv() {
  return REQUIRED_ENV.filter((v) => !v.value || !v.value.trim()).map((v) => v.name);
}

export function invalidEnv() {
  const problems: string[] = [];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (url) {
    try {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol)) problems.push("NEXT_PUBLIC_SUPABASE_URL must start with https://");
      if (u.pathname !== "/" && u.pathname !== "") problems.push("NEXT_PUBLIC_SUPABASE_URL must be the bare project URL (no /rest/v1 or other path)");
    } catch {
      problems.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL (expected https://<ref>.supabase.co)");
    }
  }
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (anon && service && anon === service) problems.push("NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are identical — the public key must be the anon/publishable key");
  if (anon?.startsWith("sb_secret_")) problems.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is a SECRET key — use the anon/publishable key here");
  return problems;
}

export function isConfigured() {
  return missingEnv().length === 0 && invalidEnv().length === 0;
}

/** Public site URL for email links, with Vercel fallbacks. */
export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit && !(process.env.VERCEL && explicit.includes("localhost"))) return explicit.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
