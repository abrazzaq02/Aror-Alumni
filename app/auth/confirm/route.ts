import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeRedirect } from "@/lib/utils";

/**
 * Handles every Supabase email link:
 *  - registration / magic links (if the email template sends a link instead of a code)
 *  - password recovery
 * Supports both the token_hash and the PKCE `code` flows.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const isRecovery = type === "recovery" || rawNext === "/reset-password";

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  if (!ok) {
    const fail = isRecovery ? "/forgot-password?error=link_expired" : "/register?error=link_expired";
    return NextResponse.redirect(new URL(fail, origin));
  }

  let next = rawNext ? safeRedirect(rawNext, "/dashboard") : null;
  if (!next) {
    // No destination given (e.g. Supabase fell back to the Site URL):
    // unfinished registrations go on to set a password.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = user
      ? await supabase.from("profiles").select("registration_completed").eq("id", user.id).maybeSingle()
      : { data: null };
    next = profile && !profile.registration_completed ? "/verify-otp" : "/dashboard";
  }
  return NextResponse.redirect(new URL(next, origin));
}
