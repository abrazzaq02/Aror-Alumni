"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { REMEMBER_COOKIE } from "./cookies";

let client: SupabaseClient | undefined;

export function createClient() {
  if (client) return client;
  const remember = typeof document === "undefined" || !document.cookie.includes(`${REMEMBER_COOKIE}=0`);
  client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: remember ? undefined : { maxAge: undefined },
  });
  return client;
}
