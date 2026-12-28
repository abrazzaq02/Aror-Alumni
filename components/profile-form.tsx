"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Briefcase, GraduationCap, Loader2, Phone, Save, Sparkles, User } from "lucide-react";
import { toast } from "sonner";
import { saveProfileAction } from "@/app/actions/profile";
import { FieldError, FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { monthYear, registrationFromEmail } from "@/lib/academic";
import { createClient } from "@/lib/supabase/client";
import type { Batch, Profile, Program } from "@/lib/types";

export function ProfileForm({
  profile,
  batches,
  programs,
  mode,
}: {
  profile: Profile;
  batches: Batch[];
  programs: Program[];
  mode: "onboarding" | "edit";
}) {
  const [state, action, pending] = useActionState(saveProfileAction, null);
  const fe = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok && state.message) toast.success(state.message);
  }, [state]);

  // Once verified, only an admin can correct these.
  const verified = profile.status === "approved";
  const [batchId, setBatchId] = useState(profile.batch_id ?? "");
  const [departmentId, setDepartmentId] = useState(profile.department_id ?? "");
  const [graduation, setGraduation] = useState<string | null>(null);
  const offered = programs.filter((p) => p.batch_id === batchId);
  const program = offered.find((p) => p.id === departmentId);
  const locked = { batch: verified && !!profile.batch_id, program: verified && !!profile.department_id, reg: verified && !!profile.registration_number };

  useEffect(() => {
    if (!batchId || !departmentId) return;
    let stale = false;
    createClient()
      .rpc("policy_graduation_date", { p_batch: batchId, p_department: departmentId })
      .then(({ data }) => !stale && setGraduation(data as string | null));
    return () => {
      stale = true;
    };
  }, [batchId, departmentId]);

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        // Submitted by hand so React does not clear the fields when there is an error.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="mode" value={mode} />

      <Section icon={User} color="#8B5CF6" title="Personal details">
        <Field label="Full Name" htmlFor="fullName" error={fe.fullName} required>
          <Input id="fullName" name="fullName" defaultValue={profile.full_name} required maxLength={100} aria-invalid={!!fe.fullName} />
        </Field>
        <Field label="University Email (verified)" htmlFor="email">
          <Input id="email" value={profile.email} disabled readOnly />
        </Field>
        <Field label="Current City" htmlFor="city" error={fe.city}>
          <Input id="city" name="city" defaultValue={profile.city ?? ""} placeholder="e.g. Sukkur" maxLength={80} />
        </Field>
        <Field label="LinkedIn Profile" htmlFor="linkedinUrl" error={fe.linkedinUrl}>
          <Input
            id="linkedinUrl"
            name="linkedinUrl"
            type="url"
            defaultValue={profile.linkedin_url ?? ""}
            placeholder="https://www.linkedin.com/in/your-name"
            aria-invalid={!!fe.linkedinUrl}
          />
        </Field>
      </Section>

      <Section icon={GraduationCap} color="#F59E0B" title="Academic background">
        <Field label="Batch" htmlFor="batchId" error={fe.batchId} required>
          <NativeSelect id="batchId" name="batchId" value={batchId} disabled={locked.batch} required aria-invalid={!!fe.batchId}
            onChange={(e) => {
              const next = e.target.value;
              setBatchId(next);
              if (!programs.some((p) => p.batch_id === next && p.id === departmentId)) setDepartmentId("");
            }}
          >
            <option value="" disabled>
              Select your batch
            </option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Registration Number"
          htmlFor="registrationNumber"
          error={fe.registrationNumber}
          required
          hint="Private: only you and the admins can see it."
        >
          <Input
            id="registrationNumber"
            name="registrationNumber"
            defaultValue={profile.registration_number ?? registrationFromEmail(profile.email)}
            placeholder="e.g. F23ARI02"
            maxLength={40}
            disabled={locked.reg}
            required
            aria-invalid={!!fe.registrationNumber}
          />
        </Field>
        <Field label="Department / Program" htmlFor="departmentId" error={fe.departmentId} required full>
          {locked.program ? (
            <Input id="departmentId" value={`${profile.degree ?? ""} ${profile.department ?? ""}`.trim()} disabled readOnly />
          ) : (
            <NativeSelect
              id="departmentId"
              name="departmentId"
              value={program ? departmentId : ""}
              onChange={(e) => setDepartmentId(e.target.value)}
              disabled={!batchId}
              required
              aria-invalid={!!fe.departmentId}
            >
              <option value="" disabled>
                {!batchId ? "Choose your batch first" : offered.length ? "Select your program" : "No programs in this batch yet"}
              </option>
              {[...new Set(offered.map((p) => p.faculty))].map((faculty) => (
                <optgroup key={faculty} label={`Faculty of ${faculty}`}>
                  {offered
                    .filter((p) => p.faculty === faculty)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.degree} {p.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </NativeSelect>
          )}
        </Field>
        {program && graduation && !profile.graduation_confirmed && (
          <p className="rounded-xl bg-brand-teal/8 px-3.5 py-2.5 text-sm sm:col-span-2">
            {program.duration}-year program. Expected graduation:{" "}
            <strong>{monthYear((verified && profile.expected_graduation_date) || graduation)}</strong>
          </p>
        )}
        {(locked.batch || locked.program || locked.reg) && (
          <p className="text-xs text-muted-foreground sm:col-span-2">These details are verified. Please contact an admin to correct them.</p>
        )}
      </Section>

      <Section icon={Briefcase} color="#0D9488" title="Career">
        <Field label="Current Job" htmlFor="currentJob" error={fe.currentJob}>
          <Input id="currentJob" name="currentJob" defaultValue={profile.current_job ?? ""} placeholder="e.g. Junior Architect" maxLength={120} />
        </Field>
        <Field label="Company" htmlFor="company" error={fe.company}>
          <Input id="company" name="company" defaultValue={profile.company ?? ""} placeholder="e.g. Studio Indus" maxLength={120} />
        </Field>
      </Section>

      <Section icon={Sparkles} color="#3B82F6" title="About you">
        <Field label="Short Bio" htmlFor="bio" error={fe.bio} full>
          <Textarea id="bio" name="bio" defaultValue={profile.bio ?? ""} maxLength={600} rows={4} placeholder="A few lines about you, your work and interests…" />
        </Field>
        <Field label="Skills" htmlFor="skills" error={fe.skills} full hint="Separate with commas — up to 20.">
          <Input id="skills" name="skills" defaultValue={profile.skills?.join(", ") ?? ""} placeholder="AutoCAD, Revit, Illustration, Conservation" />
        </Field>
      </Section>

      <Section icon={Phone} color="#22C55E" title="Contact information (optional)">
        <Field label="Contact Email" htmlFor="contactEmail" error={fe.contactEmail}>
          <Input id="contactEmail" name="contactEmail" type="email" defaultValue={profile.contact_email ?? ""} placeholder="personal@example.com" />
        </Field>
        <Field label="Phone" htmlFor="contactPhone" error={fe.contactPhone}>
          <Input id="contactPhone" name="contactPhone" defaultValue={profile.contact_phone ?? ""} placeholder="+92 300 1234567" />
        </Field>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Verified members can open your profile. Your email and the contact details you add here stay private while you are a student. After graduation, other alumni can see them.
        </p>
      </Section>

      <FormMessage error={state?.ok === false ? state.error : undefined} />

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />} {pending ? "Saving…" : mode === "onboarding" ? "Complete profile" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

function Section({
  icon: Icon,
  color,
  title,
  children,
}: {
  icon: typeof User;
  color: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
      <legend className="sr-only">{title}</legend>
      <div className="mb-5 flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl" style={{ backgroundColor: `${color}1f`, color }}>
          <Icon className="size-4.5" />
        </span>
        <h2 className="font-bold">{title}</h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({
  label,
  htmlFor,
  error,
  required,
  full,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  required?: boolean;
  full?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-2 ${full ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}
