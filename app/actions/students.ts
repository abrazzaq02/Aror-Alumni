"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { departmentSchema, fieldErrors, firstError, newStudentSchema, policySchema, studentSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

/*
 * Student, program and graduation management. Authorisation happens in the
 * database: every function checks is_admin() and table writes are limited to
 * admins by row level security. Nothing here trusts a role sent by the browser.
 */

const uuid = z.string().uuid();
const isId = (...ids: string[]) => ids.every((id) => uuid.safeParse(id).success);
const invalid = (error: z.ZodError): ActionResult => ({ ok: false, error: firstError(error), fieldErrors: fieldErrors(error) });

function failure(error: { code?: string; message: string; details?: string | null }): ActionResult {
  if (error.code === "23505") {
    if (/registration/i.test(error.message)) return { ok: false, error: "This registration number is already in use." };
    return { ok: false, error: "This already exists." };
  }
  if (error.code === "23503") return { ok: false, error: "It is still used by students or programs. Deactivate it instead." };
  if (error.code === "42501") return { ok: false, error: "Admin access required." };
  if (error.code === "P0001") return { ok: false, error: error.message };
  console.error("Admin action failed", error.code, error.message);
  return { ok: false, error: "Something went wrong. Please try again." };
}

const done = (message: string): ActionResult => {
  revalidatePath("/", "layout");
  return { ok: true, message };
};

const read = (formData: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, formData.get(k) ?? ""]));

// ---------------------------------------------------------------- students

export async function addStudent(formData: FormData): Promise<ActionResult> {
  const parsed = newStudentSchema.safeParse(
    read(formData, ["email", "fullName", "registrationNumber", "batchId", "departmentId", "enrollmentDate"]),
  );
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_add_student", {
    p_email: v.email,
    p_full_name: v.fullName,
    p_registration_number: v.registrationNumber,
    p_batch: v.batchId,
    p_department: v.departmentId,
    p_enrollment_date: v.enrollmentDate,
  });
  if (error?.code === "23505") return { ok: false, error: "This email or registration number was already added." };
  if (error) return failure(error);
  return done(`${v.fullName} was added. They join as soon as they register with ${v.email}.`);
}

export async function cancelInvite(email: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("student_invites").delete().eq("email", email);
  return error ? failure(error) : done("Removed.");
}

export async function updateStudent(userId: string, formData: FormData): Promise<ActionResult> {
  if (!isId(userId)) return { ok: false, error: "Invalid student" };
  const parsed = studentSchema.safeParse(
    read(formData, ["fullName", "registrationNumber", "batchId", "departmentId", "enrollmentDate", "academicYear", "graduationDate", "enrolled"]),
  );
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_student", {
    p_user: userId,
    p_full_name: v.fullName,
    p_registration_number: v.registrationNumber,
    p_batch: v.batchId,
    p_department: v.departmentId,
    p_enrollment_date: v.enrollmentDate,
    p_academic_year: v.academicYear,
    p_graduation_date: v.graduationDate,
    p_is_enrolled: v.enrolled,
  });
  return error ? failure(error) : done("Student record saved.");
}

export async function deleteStudent(userId: string, formData: FormData): Promise<ActionResult> {
  if (!isId(userId)) return { ok: false, error: "Invalid student" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_delete_user", { p_user: userId, p_confirm_email: String(formData.get("email") ?? "") });
  if (error) return failure(error);
  const { data: files } = await supabase.storage.from("avatars").list(userId);
  if (files?.length) await supabase.storage.from("avatars").remove(files.map((f) => `${userId}/${f.name}`));
  return done("The account was deleted.");
}

// -------------------------------------------------------------- graduation

export async function confirmGraduation(userIds: string[], date?: string): Promise<ActionResult> {
  if (!userIds.length || !isId(...userIds)) return { ok: false, error: "Choose at least one student." };
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Enter a valid date." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_confirm_graduation", { p_users: userIds, p_date: date || null });
  return error ? failure(error) : done(`${data} ${data === 1 ? "graduation" : "graduations"} confirmed.`);
}

export async function confirmGroup(batchId: string, departmentId: string | null): Promise<ActionResult> {
  if (!isId(batchId, ...(departmentId ? [departmentId] : []))) return { ok: false, error: "Invalid batch" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_confirm_group", { p_batch: batchId, p_department: departmentId });
  return error ? failure(error) : done(`${data} ${data === 1 ? "graduation" : "graduations"} confirmed.`);
}

export async function setGraduationHold(userId: string, hold: boolean, reason?: string): Promise<ActionResult> {
  if (!isId(userId)) return { ok: false, error: "Invalid student" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_graduation_hold", {
    p_user: userId,
    p_hold: hold,
    p_reason: reason?.trim().slice(0, 500) || null,
  });
  return error ? failure(error) : done(hold ? "Graduation is on hold. The student stays in Community and Networking." : "Hold removed.");
}

export async function runGraduationJob(): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_run_graduation_job");
  if (error) return failure(error);
  const r = data as { updated: number; newly_eligible: number; new_alumni: number };
  return done(`Checked. ${r.updated} updated, ${r.newly_eligible} newly eligible, ${r.new_alumni} new alumni.`);
}

/** batchId null = the default policy. */
export async function savePolicy(batchId: string | null, formData: FormData): Promise<ActionResult> {
  const parsed = policySchema.safeParse({ month: formData.get("month"), day: formData.get("day"), autoConfirm: formData.get("autoConfirm") });
  if (!parsed.success) return invalid(parsed.error);
  const target = batchId ?? (String(formData.get("batchId") ?? "") || null);
  if (target && !isId(target)) return { ok: false, error: "Choose a batch" };
  const values = { graduation_month: parsed.data.month, graduation_day: parsed.data.day, auto_confirm: parsed.data.autoConfirm };
  const supabase = await createClient();
  const { data, error } = target
    ? await supabase.from("graduation_policies").upsert({ batch_id: target, ...values }, { onConflict: "batch_id" }).select("id")
    : await supabase.from("graduation_policies").update(values).is("batch_id", null).select("id");
  if (error) return failure(error);
  if (!data?.length) return { ok: false, error: "Admin access required." };
  return done("Policy saved. Student dates were updated.");
}

export async function addBatchPolicy(formData: FormData): Promise<ActionResult> {
  const batchId = String(formData.get("batchId") ?? "");
  if (!isId(batchId)) return { ok: false, error: "Choose a batch" };
  return savePolicy(batchId, formData);
}

export async function removePolicy(policyId: string): Promise<ActionResult> {
  if (!isId(policyId)) return { ok: false, error: "Invalid policy" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("graduation_policies").delete().eq("id", policyId).not("batch_id", "is", null).select("id");
  if (error) return failure(error);
  if (!data?.length) return { ok: false, error: "The default policy cannot be removed." };
  return done("This batch now follows the default policy.");
}

// ------------------------------------------------- faculties and programs

const facultyName = z.string().trim().min(2, "Enter the faculty name").max(160);

export async function saveFaculty(facultyId: string | null, formData: FormData): Promise<ActionResult> {
  const name = facultyName.safeParse(formData.get("name"));
  if (!name.success) return { ok: false, error: firstError(name.error) };
  const supabase = await createClient();
  const { data, error } = facultyId
    ? await supabase.from("faculties").update({ name: name.data }).eq("id", facultyId).select("id")
    : await supabase.from("faculties").insert({ name: name.data }).select("id");
  if (error) return failure(error);
  return data?.length ? done("Faculty saved.") : { ok: false, error: "Admin access required." };
}

export async function addFaculty(formData: FormData): Promise<ActionResult> {
  return saveFaculty(null, formData);
}

export async function saveDepartment(departmentId: string | null, formData: FormData): Promise<ActionResult> {
  const parsed = departmentSchema.safeParse(read(formData, ["name", "facultyId", "degree", "duration"]));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const values = { name: v.name, faculty_id: v.facultyId, degree_title: v.degree, duration_years: v.duration };
  const supabase = await createClient();
  const { data, error } = departmentId
    ? await supabase.from("departments").update(values).eq("id", departmentId).select("id")
    : await supabase.from("departments").insert(values).select("id");
  if (error?.code === "23505") return { ok: false, error: "A program with this name already exists." };
  if (error) return failure(error);
  if (!data?.length) return { ok: false, error: "Admin access required." };

  if (!departmentId) {
    const batches = formData.getAll("batches").map(String).filter((id) => isId(id));
    if (batches.length) {
      const { error: linkError } = await supabase
        .from("batch_departments")
        .upsert(batches.map((batch_id) => ({ batch_id, department_id: data[0].id, is_active: true })));
      if (linkError) return failure(linkError);
    }
  }
  return done("Program saved.");
}

export async function addDepartment(formData: FormData): Promise<ActionResult> {
  return saveDepartment(null, formData);
}

export async function setActive(table: "faculties" | "departments", id: string, active: boolean): Promise<ActionResult> {
  if (!isId(id) || !["faculties", "departments"].includes(table)) return { ok: false, error: "Invalid item" };
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).update({ is_active: active }).eq("id", id).select("id");
  if (error) return failure(error);
  return data?.length ? done(active ? "Activated." : "Deactivated.") : { ok: false, error: "Admin access required." };
}

export async function setBatchProgram(batchId: string, departmentId: string, active: boolean): Promise<ActionResult> {
  if (!isId(batchId, departmentId)) return { ok: false, error: "Invalid program" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("batch_departments")
    .upsert({ batch_id: batchId, department_id: departmentId, is_active: active })
    .select("batch_id");
  if (error) return failure(error);
  return data?.length ? done(active ? "Program enabled for this batch." : "Program turned off for this batch.") : { ok: false, error: "Admin access required." };
}
