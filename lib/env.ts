/**
 * Single source of truth for Supabase settings.
 * Each variable is referenced literally so Next.js can inline NEXT_PUBLIC_ values,
 * accepts the names used by Supabase's newer dashboard / Vercel integration,
 * and trims whitespace accidentally pasted with the value.
 */
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']|["']$/g, "") || undefined;

export const env = {
  supabaseUrl: clean(process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/+$/, ""),
  supabaseAnonKey: clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ?? clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  // server-only (undefined in the browser bundle)
  get serviceRoleKey() {
    return clean(process.env.SUPABASE_SERVICE_ROLE_KEY) ?? clean(process.env.SUPABASE_SECRET_KEY);
  },
};

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

export const SUPABASE_URL = () => required("NEXT_PUBLIC_SUPABASE_URL", env.supabaseUrl);
export const SUPABASE_ANON_KEY = () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", env.supabaseAnonKey);
