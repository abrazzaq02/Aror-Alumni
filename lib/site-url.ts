import "server-only";
import { headers } from "next/headers";

/**
 * Public base URL used in email links. Order:
 * 1. NEXT_PUBLIC_SITE_URL (ignored if it still says localhost on Vercel)
 * 2. the host the current request came in on (works on any domain)
 * 3. Vercel's production / deployment URL
 */
export async function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit && !(process.env.VERCEL && explicit.includes("localhost"))) return explicit.replace(/\/+$/, "");

  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
      return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
    }
  } catch {
    // not in a request scope
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
