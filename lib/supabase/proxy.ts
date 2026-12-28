import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfigured } from "@/lib/config";
import { REMEMBER_COOKIE, applyRemember } from "./cookies";
import { env } from "@/lib/env";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/profile",
  "/family",
  "/alumni",
  "/alumni-card",
  "/search",
  "/batches",
  "/messages",
  "/requests",
  "/notifications",
  "/settings",
  "/admin",
  "/onboarding",
  "/pending",
];
const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

export async function updateSession(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const remember = request.cookies.get(REMEMBER_COOKIE)?.value !== "0";

  // Misconfigured deployment (e.g. env vars missing on Vercel): show a setup
  // page instead of crashing every route with a 500.
  if (!isConfigured()) {
    const path = request.nextUrl.pathname;
    if (path === "/setup" || path.startsWith("/api/health")) return response;
    const setupUrl = request.nextUrl.clone();
    setupUrl.pathname = "/setup";
    setupUrl.search = "";
    return NextResponse.rewrite(setupUrl);
  }

  // Supabase falls back to the Site URL root when a redirect URL is not in its
  // allow-list, e.g. "/?code=…". Forward such links to the confirm handler.
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("token_hash"))) {
    const confirmUrl = request.nextUrl.clone();
    confirmUrl.pathname = "/auth/confirm";
    return NextResponse.redirect(confirmUrl);
  }
  if (pathname === "/" && searchParams.has("error_code")) {
    const failUrl = request.nextUrl.clone();
    failUrl.pathname = "/register";
    failUrl.search = "?error=link_expired";
    return NextResponse.redirect(failUrl);
  }

  const url = env.supabaseUrl!;
  const key = env.supabaseAnonKey!;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, applyRemember(options, remember)),
        );
      },
    },
  });

  // IMPORTANT: getUser() revalidates the token with Supabase Auth.
  let user = null;
  try {
    ({
      data: { user },
    } = await supabase.auth.getUser());
  } catch (e) {
    console.error("Supabase auth check failed in proxy:", e instanceof Error ? e.message : e);
  }

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  const isAuthPage = AUTH_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

  if (!user && isProtected) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.search = "";
    redirectUrl.searchParams.set("next", path + request.nextUrl.search);
    return copyCookies(response, NextResponse.redirect(redirectUrl));
  }

  if (user && isAuthPage) {
    const redirectUrl = request.nextUrl.clone();
    const { data: admin } = await supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
    redirectUrl.pathname = admin ? "/admin" : "/dashboard";
    redirectUrl.search = "";
    return copyCookies(response, NextResponse.redirect(redirectUrl));
  }

  return response;
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  return to;
}
