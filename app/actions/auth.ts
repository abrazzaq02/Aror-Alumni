"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/site-url";
import { REMEMBER_COOKIE } from "@/lib/supabase/cookies";
import { checkRateLimit, clearAttempts, clientIp, recordAttempt } from "@/lib/rate-limit";
import {
  firstError,
  fullNameSchema,
  isUniversityEmail,
  loginSchema,
  otpSchema,
  passwordSchema,
  registerStartSchema,
  setPasswordSchema,
  universityEmail,
} from "@/lib/validation";
import { safeRedirect } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";


/* ------------------------------------------------------------------ LOGIN */

export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const { email, password } = parsed.data;
  const remember = formData.get("remember") === "on";
  const next = safeRedirect(formData.get("next"));
  const ip = await clientIp();

  const limited =
    (await checkRateLimit("login", email, { limit: 8, windowSec: 15 * 60 })) ??
    (await checkRateLimit("login-ip", ip, { limit: 30, windowSec: 15 * 60 }));
  if (limited) return { ok: false, error: limited };

  const cookieStore = await cookies();
  cookieStore.set(REMEMBER_COOKIE, remember ? "1" : "0", {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: remember ? 60 * 60 * 24 * 400 : undefined,
  });

  const supabase = await createClient({ remember });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    await Promise.all([recordAttempt("login", email), recordAttempt("login-ip", ip)]);
    if (error?.code === "email_not_confirmed") {
      return { ok: false, error: "Your email is not verified yet. Please complete registration first." };
    }
    return { ok: false, error: "Invalid email or password." };
  }

  // Defence in depth: never allow a non-university account in, even if one exists.
  if (!isUniversityEmail(data.user.email ?? "")) {
    await supabase.auth.signOut();
    return { ok: false, error: "Only @aror.edu.pk accounts can sign in." };
  }

  await clearAttempts("login", supabase);

  // Admins start in the admin panel, everyone else on the dashboard.
  if (next === "/dashboard") {
    const { data: admin } = await supabase.from("admin_roles").select("role").eq("user_id", data.user.id).maybeSingle();
    if (admin) redirect("/admin");
  }
  redirect(next);
}

/* ----------------------------------------------------------- REGISTRATION */

export async function startRegistration(
  _prev: ActionResult<{ email: string; fullName: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ email: string; fullName: string }>> {
  const parsed = registerStartSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
  });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { email, fullName } = parsed.data;

  const sent = await sendOtp(email, fullName);
  if (!sent.ok) return { ok: false, error: sent.error };
  return { ok: true, data: { email, fullName }, message: "Verification code sent to your university email." };
}

export async function resendOtp(email: string, fullName: string): Promise<ActionResult> {
  const e = universityEmail.safeParse(email);
  const n = fullNameSchema.safeParse(fullName);
  if (!e.success) return { ok: false, error: firstError(e.error) };
  return sendOtp(e.data, n.success ? n.data : "");
}

async function sendOtp(email: string, fullName: string): Promise<ActionResult> {
  const ip = await clientIp();
  const ipLimited = await checkRateLimit("otp-ip", ip, { limit: 20, windowSec: 60 * 60 });
  if (ipLimited) return { ok: false, error: ipLimited };

  // Prevent duplicate registrations.
  const supabase = await createClient();
  const { data: registered, error: lookupError } = await supabase.rpc("email_registered", { p_email: email });
  if (lookupError) {
    console.error("registration lookup failed", lookupError.message);
    return { ok: false, error: "Could not start registration. Please try again." };
  }
  if (registered) {
    return { ok: false, error: "An account with this email already exists. Please log in instead." };
  }

  const limited = await checkRateLimit("otp", email, { limit: 5, windowSec: 60 * 60, cooldownSec: 60 });
  if (limited) return { ok: false, error: limited };

  await Promise.all([recordAttempt("otp", email), recordAttempt("otp-ip", ip)]);

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      data: { full_name: fullName },
      // If the email template contains a link instead of the code, clicking
      // it signs the user in and brings them back to set their password.
      emailRedirectTo: `${await siteUrl()}/auth/confirm?next=/verify-otp`,
    },
  });
  if (error) {
    if (error.status === 429) return { ok: false, error: "Too many emails sent. Please wait a minute and try again." };
    return { ok: false, error: error.message || "Could not send verification code." };
  }
  return { ok: true, message: "A new code has been sent." };
}

export async function verifyRegistrationOtp(email: string, token: string): Promise<ActionResult> {
  const e = universityEmail.safeParse(email);
  const t = otpSchema.safeParse(token);
  if (!e.success) return { ok: false, error: firstError(e.error) };
  if (!t.success) return { ok: false, error: firstError(t.error) };

  const limited = await checkRateLimit("otp-verify", e.data, { limit: 8, windowSec: 15 * 60 });
  if (limited) return { ok: false, error: limited };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: e.data, token: t.data, type: "email" });
  if (error || !data.user) {
    await recordAttempt("otp-verify", e.data);
    return { ok: false, error: "That code is invalid or has expired. Request a new one." };
  }
  await clearAttempts("otp-verify", supabase);
  return { ok: true, message: "Email verified!" };
}

export async function completeRegistration(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = setPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isUniversityEmail(user.email ?? "")) {
    return { ok: false, error: "Your verification session expired. Please start registration again." };
  }
  if (!user.email_confirmed_at) {
    return { ok: false, error: "Please verify your email first." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("registration_completed")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.registration_completed) redirect("/dashboard");

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "weak_password") {
      return { ok: false, error: "Password is too weak. Use upper and lower case letters and numbers." };
    }
    if (error.code === "same_password") {
      // already set — continue
    } else {
      return { ok: false, error: error.message };
    }
  }

  const fullName = fullNameSchema.safeParse(formData.get("fullName"));
  const { error: updateError } = await supabase.rpc("complete_registration", {
    p_full_name: fullName.success ? fullName.data : null,
  });
  if (updateError) {
    console.error("complete_registration failed", updateError.message);
    return { ok: false, error: "Could not finish registration. Please try again." };
  }

  redirect("/onboarding");
}

/* --------------------------------------------------------- PASSWORD RESET */

export async function requestPasswordReset(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = universityEmail.safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const email = parsed.data;
  const ip = await clientIp();

  const limited =
    (await checkRateLimit("reset", email, { limit: 3, windowSec: 60 * 60, cooldownSec: 60 })) ??
    (await checkRateLimit("reset-ip", ip, { limit: 10, windowSec: 60 * 60 }));
  if (limited) return { ok: false, error: limited };
  await Promise.all([recordAttempt("reset", email), recordAttempt("reset-ip", ip)]);

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/reset-password`,
  });

  // Same response whether or not the account exists (prevents account enumeration).
  return {
    ok: true,
    message: "If an account exists for this email, a password reset link is on its way.",
  };
}

export async function updatePasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = setPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Your reset link has expired. Please request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { ok: false, error: "Choose a password you haven't used before." };
    return { ok: false, error: error.message };
  }
  redirect("/dashboard?passwordUpdated=1");
}

export async function changePasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const current = String(formData.get("currentPassword") ?? "");
  const parsed = setPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!current) return { ok: false, error: "Enter your current password" };
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  if (!passwordSchema.safeParse(parsed.data.password).success) return { ok: false, error: "Invalid password" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "Please sign in again." };

  const limited = await checkRateLimit("change-password", user.id, { limit: 5, windowSec: 15 * 60 });
  if (limited) return { ok: false, error: limited };

  const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (verifyError) {
    await recordAttempt("change-password", user.id);
    return { ok: false, error: "Your current password is incorrect." };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, message: "Password updated successfully." };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
