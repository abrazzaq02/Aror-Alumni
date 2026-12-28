import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GraduationCap, History, PauseCircle, PlayCircle, Trash2, UserPen } from "lucide-react";
import { deleteStudent, setGraduationHold, updateStudent } from "@/app/actions/students";
import { AcademicBadges } from "@/components/academic-badges";
import { ActionButton, ActionForm, FormButton, FormField } from "@/components/action-form";
import { AuditList } from "@/components/admin/audit-list";
import { StatusBadge } from "@/components/admin/status-badge";
import { StudentFields } from "@/components/admin/student-fields";
import { UserActions } from "@/components/admin/user-actions";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { academicLabel, monthYear, ordinal } from "@/lib/academic";
import type { AuditRow } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { loadPrograms } from "@/lib/programs";
import type { Profile } from "@/lib/types";
import { ConfirmGraduation } from "./confirm-graduation";

export const metadata: Metadata = { title: "Student record" };

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, role } = await requireAdmin();
  const { data: s, error } = await supabase
    .from("profiles")
    .select("*, batches(name), departments(duration_years, faculties(name))")
    .eq("id", id)
    .maybeSingle<
      Profile & { batches: { name: string } | null; departments: { duration_years: number; faculties: { name: string } | null } | null }
    >();
  if (error) throw new Error("Could not load this record. Please try again.");
  if (!s) notFound();

  const [{ data: roleRow }, { data: batches }, programs, { data: history }, { data: today }] = await Promise.all([
    supabase.from("admin_roles").select("role").eq("user_id", id).maybeSingle<{ role: "admin" | "super_admin" }>(),
    supabase.from("batches").select("id,name").order("year", { ascending: false }),
    loadPrograms(supabase),
    supabase.from("audit_logs").select("*").eq("entity", "profiles").eq("entity_id", id).order("id", { ascending: false }).limit(50),
    supabase.rpc("university_today"),
    supabase.rpc("admin_log_view", { p_user: id }),
  ]);

  const editable = !roleRow || role === "super_admin";
  const verified = s.status === "approved" && s.onboarding_completed;
  const graduated = s.academic_status === "alumni";
  const duration = s.departments?.duration_years ?? 5;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/admin/users">
          <ArrowLeft /> All registered
        </Link>
      </Button>

      <section className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:flex-row sm:items-center">
        <UserAvatar name={s.full_name} src={s.avatar_url} seed={s.id} className="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-semibold">{s.full_name || "No name yet"}</h2>
          <p className="break-all text-sm text-muted-foreground">{[s.email, s.registration_number].filter(Boolean).join(" · ")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.onboarding_completed ? <StatusBadge status={s.status} /> : <Badge variant="secondary">Profile not finished</Badge>}
            {verified && <AcademicBadges status={s.academic_status} year={s.academic_year} />}
            {s.graduation_hold && <Badge variant="danger">Graduation on hold</Badge>}
            {roleRow && <Badge>{roleRow.role === "super_admin" ? "Super admin" : "Admin"}</Badge>}
          </div>
        </div>
        <UserActions userId={s.id} status={s.status} role={roleRow?.role ?? null} isSelf={s.id === user.id} canManageRoles={role === "super_admin"} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <h3 className="mb-4 flex items-center gap-2 font-bold">
              <UserPen className="size-5 text-brand-purple" /> Student record
            </h3>
            {editable ? (
              <ActionForm action={updateStudent.bind(null, s.id)} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <StudentFields student={s} batches={batches ?? []} programs={programs} />
                  <FormField name="academicYear" label="Academic year" hint="Automatic follows the enrollment date.">
                    <NativeSelect id="academicYear" name="academicYear" defaultValue={s.academic_year_override ?? ""}>
                      <option value="">Automatic</option>
                      {Array.from({ length: duration }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {ordinal(n)} Year
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>
                  <FormField name="graduationDate" label="Graduation date (exception)" hint="Empty = the batch policy.">
                    <Input id="graduationDate" name="graduationDate" type="date" defaultValue={s.graduation_date_override ?? ""} />
                  </FormField>
                  <FormField name="enrolled" label="Enrollment">
                    <NativeSelect id="enrolled" name="enrolled" defaultValue={s.is_enrolled ? "yes" : "no"}>
                      <option value="yes">Enrolled</option>
                      <option value="no">Left the university</option>
                    </NativeSelect>
                  </FormField>
                </div>
                <FormButton>Save record</FormButton>
              </ActionForm>
            ) : (
              <p className="text-sm text-muted-foreground">Only a super admin can edit an admin&apos;s record.</p>
            )}
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <h3 className="mb-2 flex items-center gap-2 font-bold">
              <History className="size-5 text-brand-blue" /> History
            </h3>
            <AuditList supabase={supabase} rows={(history ?? []) as AuditRow[]} linkPeople={false} />
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <h3 className="mb-3 flex items-center gap-2 font-bold">
              <GraduationCap className="size-5 text-brand-teal" /> Graduation
            </h3>
            <dl className="space-y-2 text-sm">
              <Row label="Batch" value={s.batches?.name} />
              <Row label="Program" value={[s.degree, s.department].filter(Boolean).join(" ")} />
              <Row label="Faculty" value={s.departments?.faculties?.name} />
              <Row label="Status" value={academicLabel(s.academic_status, s.academic_year)} />
              {graduated ? (
                <Row label="Graduated" value={monthYear(s.graduation_date ?? s.expected_graduation_date)} />
              ) : (
                <Row label="Expected" value={monthYear(s.expected_graduation_date)} />
              )}
              {s.graduation_hold && <Row label="Hold reason" value={s.graduation_hold_reason} />}
            </dl>
            {editable && verified && (
              <div className="mt-4 space-y-2 border-t border-border/60 pt-4">
                {!graduated && (
                  <ConfirmGraduation userId={s.id} name={s.full_name} reached={s.academic_status === "graduation_eligible"} today={(today as string) ?? ""} />
                )}
                {s.graduation_hold ? (
                  <ActionButton className="w-full" variant="outline" action={setGraduationHold.bind(null, s.id, false)}>
                    <PlayCircle /> Remove hold
                  </ActionButton>
                ) : (
                  <ActionButton
                    className="w-full"
                    variant="outline"
                    ask={graduated ? "Undo this graduation? Give the reason (kept in the history):" : "Reason for the hold (kept in the history):"}
                    action={setGraduationHold.bind(null, s.id, true)}
                  >
                    <PauseCircle /> {graduated ? "Undo graduation" : "Hold graduation"}
                  </ActionButton>
                )}
              </div>
            )}
          </section>

          {role === "super_admin" && !roleRow && s.id !== user.id && (
            <section className="rounded-2xl border border-destructive/30 bg-card p-5 shadow-soft">
              <h3 className="mb-1 flex items-center gap-2 font-bold text-destructive">
                <Trash2 className="size-5" /> Delete account
              </h3>
              <p className="mb-3 text-sm text-muted-foreground">
                Permanent. The profile and all of this person&apos;s chats are deleted, for both sides. To block access only, use Suspend.
              </p>
              <ActionForm action={deleteStudent.bind(null, s.id)} confirmText={`Permanently delete ${s.full_name || s.email}?`} className="space-y-3">
                <FormField name="email" label="Type the email to confirm">
                  <Input id="email" name="email" autoComplete="off" placeholder={s.email} />
                </FormField>
                <FormButton variant="destructive">Delete permanently</FormButton>
              </ActionForm>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value || "—"}</dd>
    </div>
  );
}
