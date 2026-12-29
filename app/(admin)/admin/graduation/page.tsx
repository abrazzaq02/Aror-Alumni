import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CheckCheck, GraduationCap, History, PauseCircle, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { addBatchPolicy, confirmGroup, removePolicy, runGraduationJob, savePolicy, setGraduationHold } from "@/app/actions/students";
import { ActionButton, ActionForm, FormButton, FormField } from "@/components/action-form";
import { AuditList } from "@/components/admin/audit-list";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { monthYear } from "@/lib/academic";
import type { AuditRow } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { timeAgo } from "@/lib/utils";
import { EligibleList, type EligibleStudent } from "./eligible-list";

export const metadata: Metadata = { title: "Graduation" };

interface Policy {
  id: string;
  batch_id: string | null;
  graduation_month: number;
  graduation_day: number;
  auto_confirm: boolean;
  batches: { name: string; year: number } | null;
}

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2000, i, 1)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
);

export default async function GraduationPage() {
  const { supabase } = await requireAdmin();
  const student = "id,full_name,avatar_url,registration_number,department,department_id,batch_id,expected_graduation_date,graduation_hold_reason,batches(name)";
  const [eligible, held, policies, batches, runs, transitions, stats, health] = await Promise.all([
    supabase
      .from("profiles")
      .select(student, { count: "exact" })
      .eq("academic_status", "graduation_eligible")
      .eq("status", "approved")
      .eq("onboarding_completed", true)
      .order("expected_graduation_date")
      .order("full_name")
      .limit(200),
    supabase.from("profiles").select(student).eq("graduation_hold", true).order("full_name").limit(200),
    supabase.from("graduation_policies").select("id,batch_id,graduation_month,graduation_day,auto_confirm,batches(name,year)"),
    supabase.from("batches").select("id,name,year").order("year", { ascending: false }),
    supabase.from("graduation_runs").select("*").order("id", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("audit_logs").select("*").eq("action", "academic_status_changed").order("id", { ascending: false }).limit(20),
    supabase.rpc("get_admin_stats"),
    supabase.rpc("app_health"),
  ]);
  const failed = [eligible, held, policies, batches, runs, transitions, stats].find((r) => r.error);
  if (failed) throw new Error("Could not load graduation. Please try again.");

  const waiting = (eligible.data ?? []) as unknown as EligibleStudent[];
  const onHold = (held.data ?? []) as unknown as EligibleStudent[];
  const rules = ((policies.data ?? []) as unknown as Policy[]).sort((a, b) => (b.batches?.year ?? 0) - (a.batches?.year ?? 0));
  const fallback = rules.find((p) => !p.batch_id);
  const special = rules.filter((p) => p.batch_id);
  const free = (batches.data ?? []).filter((b) => !special.some((p) => p.batch_id === b.id));
  const upcoming = (stats.data?.upcoming ?? []) as { batch: string; department: string; date: string; students: number }[];
  const groups = [...new Map(waiting.map((s) => [s.batch_id, s.batches?.name ?? "Batch"]))].filter((g): g is [string, string] => !!g[0]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="flex items-center gap-2 font-bold">
            <CalendarClock className="size-5 text-brand-teal" /> Automatic check
            <Badge variant={health.data?.graduation_job ? "success" : "danger"}>{health.data?.graduation_job ? "Runs daily" : "Not scheduled"}</Badge>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {health.data?.graduation_job
              ? "Every night at 00:05 Pakistan time the database updates each student's year and marks who reached the graduation date."
              : "The daily job is off. In Supabase, turn on the pg_cron extension, then run the setup SQL again."}
            {runs.data && ` Last run ${timeAgo(runs.data.created_at)}: ${runs.data.updated_count} updated.`}
          </p>
        </div>
        <ActionButton variant="outline" action={runGraduationJob}>
          <Play /> Run now
        </ActionButton>
      </section>

      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold">
            <GraduationCap className="size-5 text-primary" /> Waiting for confirmation ({eligible.count ?? 0})
          </h2>
          <div className="flex flex-wrap gap-2">
            {groups.map(([id, name]) => (
              <ActionButton
                key={id}
                size="sm"
                variant="teal"
                action={confirmGroup.bind(null, id, null)}
                confirmText={`Confirm graduation for every eligible student of ${name}? They move from Community and Networking to Alumni.`}
              >
                <CheckCheck /> Confirm all of {name}
              </ActionButton>
            ))}
          </div>
        </div>
        <EligibleList students={waiting} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <CalendarClock className="size-5 text-brand-blue" /> Upcoming, next 12 months
          </h2>
          {upcoming.length ? (
            <ul className="divide-y divide-border/60 text-sm">
              {upcoming.map((u) => (
                <li key={`${u.batch}${u.department}${u.date}`} className="flex justify-between gap-3 py-2.5">
                  <span>
                    <strong className="font-semibold">{u.batch}</strong> · {u.department}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {monthYear(u.date)} · {u.students}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nobody graduates in the next 12 months.</p>
          )}
        </section>
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <PauseCircle className="size-5 text-brand-orange" /> On hold ({onHold.length})
          </h2>
          {onHold.length ? (
            <ul className="divide-y divide-border/60">
              {onHold.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/users/${s.id}`} className="font-semibold hover:text-primary">
                      {s.full_name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{s.graduation_hold_reason}</p>
                  </div>
                  <ActionButton size="sm" variant="outline" action={setGraduationHold.bind(null, s.id, false)}>
                    <RotateCcw /> Remove hold
                  </ActionButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No graduation is on hold.</p>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <h2 className="flex items-center gap-2 font-bold">
          <SlidersHorizontal className="size-5 text-brand-purple" /> Graduation policies
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          Graduation year = enrollment year + program duration. The policy sets the month and day. New batches use the default without any change.
        </p>
        <div className="space-y-3">
          {fallback && <PolicyForm title="Default, all other batches" policy={fallback} />}
          {special.map((p) => (
            <PolicyForm key={p.id} title={p.batches?.name ?? "Batch"} policy={p} />
          ))}
          {free.length > 0 && (
            <ActionForm action={addBatchPolicy} className="space-y-3 rounded-2xl border border-dashed border-border p-4">
              <p className="text-sm font-bold">Add a special date for one batch</p>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_110px_auto] sm:items-end">
                <FormField name="batchId" label="Batch">
                  <NativeSelect name="batchId" aria-label="Batch" required defaultValue="">
                    <option value="" disabled>
                      Choose a batch
                    </option>
                    {free.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <MonthDay month={12} day={1} />
                <FormButton variant="outline">Add</FormButton>
              </div>
            </ActionForm>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <h2 className="mb-2 flex items-center gap-2 font-bold">
          <History className="size-5 text-brand-blue" /> Latest status changes
        </h2>
        <AuditList supabase={supabase} rows={(transitions.data ?? []) as AuditRow[]} />
      </section>
    </div>
  );
}

function PolicyForm({ title, policy }: { title: string; policy: Policy }) {
  return (
    <ActionForm action={savePolicy.bind(null, policy.batch_id)} className="space-y-3 rounded-2xl border border-border/60 bg-background/50 p-4">
      <p className="text-sm font-bold">{title}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_110px_auto_auto] sm:items-end">
        <MonthDay month={policy.graduation_month} day={policy.graduation_day} />
        <FormButton>Save</FormButton>
        {policy.batch_id && (
          <ActionButton variant="ghost" action={removePolicy.bind(null, policy.id)} confirmText={`${title} will follow the default policy. Continue?`}>
            Use default
          </ActionButton>
        )}
      </div>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input type="checkbox" name="autoConfirm" defaultChecked={policy.auto_confirm} className="mt-0.5 size-4 accent-[#7A1F2B]" />
        <span>
          Confirm automatically on this date
          <span className="block text-xs text-muted-foreground">Off: an admin confirms who graduated. Students on hold are never confirmed automatically.</span>
        </span>
      </label>
    </ActionForm>
  );
}

function MonthDay({ month, day }: { month: number; day: number }) {
  return (
    <>
      <FormField name="month" label="Month">
        <NativeSelect name="month" aria-label="Month" defaultValue={month}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField name="day" label="From day">
        <Input name="day" aria-label="From day" type="number" min={1} max={28} defaultValue={day} required />
      </FormField>
    </>
  );
}
