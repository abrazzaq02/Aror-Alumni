"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { REMEMBER_COOKIE } from "./cookies";
import { env } from "@/lib/env";

let client: SupabaseClient | undefined;

export function createClient() {
  if (client) return client;
  const remember = typeof document === "undefined" || !document.cookie.includes(`${REMEMBER_COOKIE}=0`);
  client = createBrowserClient(env.supabaseUrl!, env.supabaseAnonKey!, {
    cookieOptions: remember ? undefined : { maxAge: undefined },
  });
  return client;
}
