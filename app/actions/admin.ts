"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { batchSchema, fieldErrors, firstError } from "@/lib/validation";
import type { AccountStatus, ActionResult } from "@/lib/types";

/*
 * Every admin action is authorised in the database: the RPCs check is_admin()
 * and RLS policies restrict batch/report/settings writes to admins. The
 * frontend checks are only for UX.
 */

function clean(message: string) {
  return message.replace(/^.*?ERROR:\s*/i, "");
}

export async function setUserStatus(userId: string, status: AccountStatus, reason?: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(userId).success) return { ok: false, error: "Invalid user" };
  if (!["pending", "approved", "rejected", "suspended"].includes(status)) return { ok: false, error: "Invalid status" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_user_status", {
    p_user: userId,
    p_status: status,
    p_reason: reason?.trim().slice(0, 300) || null,
  });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `User ${status === "approved" ? "approved" : status}.` };
}

export async function setUserRole(userId: string, role: "admin" | "super_admin" | null): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(userId).success) return { ok: false, error: "Invalid user" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_role", { p_user: userId, p_role: role });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/admin", "layout");
  return { ok: true, message: role ? "Admin role granted." : "Admin role removed." };
}

function readBatch(formData: FormData) {
  return batchSchema.safeParse(Object.fromEntries(["name", "season", "year", "startDate", "color", "description"].map((k) => [k, formData.get(k) ?? ""])));
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function batchError(error: { code?: string; message: string }): ActionResult {
  if (error.code === "23505") return { ok: false, error: "A batch with this name, or this intake and year, already exists." };
  if (error.code === "42501") return { ok: false, error: "Admin access required." };
  return { ok: false, error: clean(error.message) };
}

function refreshLists() {
  revalidatePath("/", "layout");
}

export async function createBatch(formData: FormData): Promise<ActionResult> {
  const parsed = readBatch(formData);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  const { name, season, year, startDate, color, description } = parsed.data;
  const slug = slugify(name);
  if (!slug) return { ok: false, error: "Use letters or numbers in the batch name." };
  const supabase = await createClient();
  const { error } = await supabase.from("batches").insert({
    name,
    slug,
    season,
    year,
    start_date: startDate,
    color,
    description: description ?? `Students who enrolled in ${year}.`,
  });
  if (error) return batchError(error);
  refreshLists();
  return { ok: true, message: `${name} created. Open it to choose its programs.` };
}

export async function updateBatch(batchId: string, formData: FormData): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(batchId).success) return { ok: false, error: "Invalid batch" };
  const parsed = readBatch(formData);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  const { name, season, year, startDate, color, description } = parsed.data;
  const slug = slugify(name);
  if (!slug) return { ok: false, error: "Use letters or numbers in the batch name." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("batches")
    .update({ name, slug, season, year, start_date: startDate, color, description: description ?? null })
    .eq("id", batchId)
    .select("id");
  if (error) return batchError(error);
  if (!data?.length) return { ok: false, error: "Admin access required." };
  refreshLists();
  return { ok: true, message: "Batch saved. Student records were updated." };
}

export async function toggleBatch(batchId: string, isActive: boolean): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(batchId).success) return { ok: false, error: "Invalid batch" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("batches")
    .update({ is_active: isActive })
    .eq("id", batchId)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Admin access required." };
  refreshLists();
  return { ok: true, message: isActive ? "Batch activated." : "Batch deactivated. New students cannot choose it." };
}

export async function updateReport(
  reportId: string,
  status: "resolved" | "dismissed",
  note?: string,
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(reportId).success) return { ok: false, error: "Invalid report" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("reports")
    .update({ status, admin_note: note?.trim().slice(0, 1000) || null, resolved_by: user?.id })
    .eq("id", reportId)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Admin access required." };
  revalidatePath("/admin/reports");
  return { ok: true, message: `Report ${status}.` };
}

export async function setRequireApproval(value: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("app_settings")
    .update({ require_admin_approval: value })
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Admin access required." };
  revalidatePath("/admin", "layout");
  return { ok: true, message: value ? "New accounts now need admin approval." : "New accounts are auto-approved." };
}
