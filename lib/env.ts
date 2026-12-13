/**
 * Single source of truth for Supabase settings.
 * Each variable is referenced literally so Next.js can inline NEXT_PUBLIC_ values,
 * accepts the names used by Supabase's newer dashboard / Vercel integration,
 * and trims whitespace accidentally pasted with the value.
 */
import { SUPABASE_PUBLIC } from "../supabase.public";

const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']|["']$/g, "") || undefined;

export const env = {
  supabaseUrl: (clean(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? clean(SUPABASE_PUBLIC.url))?.replace(/\/+$/, ""),
  // next.config.ts also maps SUPABASE_ANON_KEY / *_PUBLISHABLE_KEY onto this name
  supabaseAnonKey:
    clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
    clean(SUPABASE_PUBLIC.anonKey),
};

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

export const SUPABASE_URL = () => required("NEXT_PUBLIC_SUPABASE_URL", env.supabaseUrl);
export const SUPABASE_ANON_KEY = () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", env.supabaseAnonKey);
