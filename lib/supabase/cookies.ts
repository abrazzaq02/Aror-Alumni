import type { CookieOptions } from "@supabase/ssr";

export const REMEMBER_COOKIE = "aa_remember";

/**
 * When the user unticks "Remember me", auth cookies become session cookies
 * (removed when the browser closes) by dropping maxAge/expires.
 */
export function applyRemember(options: CookieOptions | undefined, remember: boolean): CookieOptions {
  const opts: CookieOptions = { ...(options ?? {}) };
  if (!remember && opts.maxAge !== 0) {
    delete opts.maxAge;
    delete opts.expires;
  }
  return opts;
}
