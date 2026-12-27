"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, firstError, privacySchema, profileSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";
import { env } from "@/lib/env";
import { degreeFor } from "@/lib/constants";

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function readProfileForm(formData: FormData) {
  return {
    fullName: formData.get("fullName"),
    batchId: formData.get("batchId"),
    department: formData.get("department"),
    graduationYear: formData.get("graduationYear"),
    currentJob: formData.get("currentJob") ?? "",
    company: formData.get("company") ?? "",
    city: formData.get("city") ?? "",
    linkedinUrl: formData.get("linkedinUrl") ?? "",
    bio: formData.get("bio") ?? "",
    skills: formData.get("skills") ?? "",
    contactEmail: formData.get("contactEmail") ?? "",
    contactPhone: formData.get("contactPhone") ?? "",
  };
}

export async function saveProfileAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  const parsed = profileSchema.safeParse(readProfileForm(formData));
  if (!parsed.success) {
    return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  }
  const v = parsed.data;
  const mode = formData.get("mode") === "onboarding" ? "onboarding" : "edit";

  // batch must exist and be active
  const { data: batch } = await supabase.from("batches").select("id").eq("id", v.batchId).maybeSingle();
  if (!batch) return { ok: false, error: "Please select a valid batch", fieldErrors: { batchId: "Invalid batch" } };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: v.fullName,
      batch_id: v.batchId,
      degree: degreeFor(v.department),
      department: v.department,
      graduation_year: v.graduationYear,
      current_job: v.currentJob ?? null,
      company: v.company ?? null,
      city: v.city ?? null,
      linkedin_url: v.linkedinUrl ?? null,
      bio: v.bio ?? null,
      skills: v.skills,
      contact_email: v.contactEmail ?? null,
      contact_phone: v.contactPhone ?? null,
      onboarding_completed: true,
    })
    .eq("id", user.id);

  if (error) return { ok: false, error: "Could not save your profile. " + error.message };

  revalidatePath("/", "layout");
  if (mode === "onboarding") redirect("/dashboard?welcome=1");
  return { ok: true, message: "Profile updated successfully." };
}

export async function updateAvatarAction(avatarUrl: string | null): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  if (avatarUrl) {
    const base = `${env.supabaseUrl}/storage/v1/object/public/avatars/${user.id}/`;
    if (!avatarUrl.startsWith(base)) return { ok: false, error: "Invalid avatar location." };
  }

  const { data: current } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).single();
  const { error } = await supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", user.id);
  if (error) return { ok: false, error: error.message };

  // remove the previous file
  const prefix = `/storage/v1/object/public/avatars/`;
  const old = current?.avatar_url as string | null;
  if (old && old !== avatarUrl && old.includes(prefix)) {
    const path = old.split(prefix)[1];
    if (path?.startsWith(`${user.id}/`)) await supabase.storage.from("avatars").remove([path]);
  }

  revalidatePath("/", "layout");
  return { ok: true, message: avatarUrl ? "Profile picture updated." : "Profile picture removed." };
}

export async function savePrivacyAction(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  const parsed = privacySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const { error } = await supabase.from("user_privacy").update(parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Privacy settings saved." };
}

export async function touchLastSeenAction() {
  const { supabase, user } = await currentUser();
  if (user) await supabase.rpc("touch_last_seen");
}
