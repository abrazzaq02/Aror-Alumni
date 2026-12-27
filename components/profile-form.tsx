"use client";

import { useActionState, useEffect } from "react";
import { Briefcase, GraduationCap, Phone, Save, Sparkles, User } from "lucide-react";
import { toast } from "sonner";
import { saveProfileAction } from "@/app/actions/profile";
import { FieldError, FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { DEPARTMENTS, FACULTIES, degreeFor } from "@/lib/constants";
import type { Batch, Profile } from "@/lib/types";

export function ProfileForm({
  profile,
  batches,
  mode,
}: {
  profile: Profile;
  batches: Batch[];
  mode: "onboarding" | "edit";
}) {
  const [state, action] = useActionState(saveProfileAction, null);
  const fe = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok && state.message) toast.success(state.message);
  }, [state]);

  const year = new Date().getFullYear();
  // A department that is no longer offered must be chosen again.
  const department = DEPARTMENTS.find((d) => d === profile.department) ?? "";

  return (
    <form action={action} className="space-y-6">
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
          <NativeSelect id="batchId" name="batchId" defaultValue={profile.batch_id ?? ""} required aria-invalid={!!fe.batchId}>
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
        <Field label="Graduation Year" htmlFor="graduationYear" error={fe.graduationYear} required hint="The community opens in this year. Changing it after approval needs a new approval.">
          <Input
            id="graduationYear"
            name="graduationYear"
            type="number"
            min={1990}
            max={year + 6}
            defaultValue={profile.graduation_year ?? ""}
            placeholder={String(year)}
            required
            aria-invalid={!!fe.graduationYear}
          />
        </Field>
        <Field label="Department / Program" htmlFor="department" error={fe.department} required full>
          <NativeSelect id="department" name="department" defaultValue={department} required aria-invalid={!!fe.department}>
            <option value="" disabled>
              Select your program
            </option>
            {FACULTIES.map((f) => (
              <optgroup key={f.name} label={`Faculty of ${f.name}`}>
                {f.departments.map((d) => (
                  <option key={d} value={d}>
                    {degreeFor(d)} {d}
                  </option>
                ))}
              </optgroup>
            ))}
          </NativeSelect>
        </Field>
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
          All approved alumni can see your whole profile, including your university email and any contact email or phone you add here.
        </p>
      </Section>

      <FormMessage error={state?.ok === false ? state.error : undefined} />

      <div className="flex justify-end">
        <SubmitButton size="lg" pendingText="Saving…">
          <Save /> {mode === "onboarding" ? "Complete profile" : "Save changes"}
        </SubmitButton>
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
