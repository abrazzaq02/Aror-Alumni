import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { canChat, isAlumni, isVerified } from "@/lib/access";
import { isConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export type AdminRole = "admin" | "super_admin" | null;

/** Loads the signed-in user, their profile and admin role once per request. */
export const getAuthContext = cache(async () => {
  await connection(); // always render per request (never prerender auth state)
  if (!isConfigured()) redirect("/setup");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null, profile: null as Profile | null, role: null as AdminRole };

  const [{ data: profile, error: profileError }, { data: roleRow, error: roleError }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>(),
    supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle<{ role: AdminRole }>(),
  ]);

  // A failed query is not a missing profile: show the error page rather than
  // letting requireUser() sign the user out.
  const loadError = profileError ?? roleError;
  if (loadError) {
    console.error("Could not load account", loadError.code, loadError.message);
    throw new Error("Could not load your account. Please try again.");
  }

  return { supabase, user, profile: profile ?? null, role: roleRow?.role ?? null };
});

/** Use in protected pages. Redirects to the right step of the funnel. */
export async function requireUser() {
  const ctx = await getAuthContext();
  if (!ctx.user) redirect("/login");
  if (!ctx.profile) redirect("/auth/signout");
  if (!ctx.profile.registration_completed) redirect("/verify-otp?step=password");
  return ctx as typeof ctx & { user: NonNullable<typeof ctx.user>; profile: Profile };
}

export async function requireOnboarded() {
  const ctx = await requireUser();
  if (!ctx.profile.onboarding_completed) redirect("/onboarding");
  return ctx;
}

/** Community and Networking, Alumni and Search: verified students and alumni (also enforced by the database). */
export async function requireVerified() {
  const ctx = await requireOnboarded();
  if (!isVerified(ctx.profile)) redirect("/pending");
  return ctx;
}

/** Messages and message requests: enrolled students and alumni. */
export async function requireChat() {
  const ctx = await requireVerified();
  if (!canChat(ctx.profile)) redirect("/dashboard");
  return ctx;
}

/** Alumni card: confirmed alumni only, admins included. */
export async function requireAlumni() {
  const ctx = await requireVerified();
  if (!isAlumni(ctx.profile)) redirect("/dashboard?notice=alumni-only");
  return ctx;
}

/** Admin accounts do not need a member profile. */
export async function requireAdmin() {
  const ctx = await requireUser();
  if (!ctx.role) redirect("/dashboard");
  if (ctx.profile.status !== "approved") redirect("/pending");
  return ctx;
}
