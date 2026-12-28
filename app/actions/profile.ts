"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, firstError, profileSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";
import { env } from "@/lib/env";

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
    departmentId: formData.get("departmentId"),
    registrationNumber: formData.get("registrationNumber"),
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

  // Verified academic details are locked, so the form does not send them.
  const { data: current } = await supabase
    .from("profiles")
    .select("status,batch_id,department_id,registration_number")
    .eq("id", user.id)
    .single();
  if (!current) return { ok: false, error: "Could not load your profile. Please try again." };
  const form = readProfileForm(formData);
  if (current.status === "approved") {
    form.batchId = current.batch_id ?? form.batchId;
    form.departmentId = current.department_id ?? form.departmentId;
    form.registrationNumber = current.registration_number ?? form.registrationNumber;
  }

  const parsed = profileSchema.safeParse(form);
  if (!parsed.success) {
    return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  }
  const v = parsed.data;
  const mode = formData.get("mode") === "onboarding" ? "onboarding" : "edit";

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: v.fullName,
      batch_id: v.batchId,
      department_id: v.departmentId,
      registration_number: v.registrationNumber,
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

  if (error?.code === "23505") {
    const message = "This registration number is already used by another account. Check it, or contact an admin.";
    return { ok: false, error: message, fieldErrors: { registrationNumber: message } };
  }
  if (error) return { ok: false, error: error.code === "P0001" ? error.message : "Could not save your profile. Please try again." };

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

export async function touchLastSeenAction() {
  const { supabase, user } = await currentUser();
  if (user) await supabase.rpc("touch_last_seen");
}
