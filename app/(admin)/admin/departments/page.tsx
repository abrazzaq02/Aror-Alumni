import type { Metadata } from "next";
import { Building2, ChevronDown, Plus, School } from "lucide-react";
import { addDepartment, addFaculty, saveDepartment, saveFaculty, setActive } from "@/app/actions/students";
import { ActionForm, FormButton, FormField } from "@/components/action-form";
import { Toggle } from "@/components/admin/toggle";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Faculties and programs" };

interface Faculty {
  id: string;
  name: string;
  is_active: boolean;
}
interface Department extends Faculty {
  faculty_id: string;
  degree_title: string;
  duration_years: number;
}

export default async function DepartmentsPage() {
  const { supabase } = await requireAdmin();
  const [f, d, b, stats] = await Promise.all([
    supabase.from("faculties").select("id,name,is_active").order("name"),
    supabase.from("departments").select("id,name,is_active,faculty_id,degree_title,duration_years").order("name"),
    supabase.from("batches").select("id,name").eq("is_active", true).order("year", { ascending: false }),
    supabase.rpc("get_admin_stats"),
  ]);
  if (f.error || d.error) throw new Error("Could not load the programs. Please try again.");
  const faculties = (f.data ?? []) as Faculty[];
  const departments = (d.data ?? []) as Department[];
  const counts = new Map(((stats.data?.by_department ?? []) as { id: string; students: number; alumni: number }[]).map((x) => [x.id, x]));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        {faculties.map((faculty) => {
          const list = departments.filter((x) => x.faculty_id === faculty.id);
          return (
            <section key={faculty.id} className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
              <div className="flex items-start justify-between gap-4">
                <h2 className="flex items-center gap-2 font-bold">
                  <School className="size-5 shrink-0 text-brand-purple" /> {faculty.name}
                </h2>
                <Toggle checked={faculty.is_active} label={`${faculty.name} active`} action={setActive.bind(null, "faculties", faculty.id)} />
              </div>
              <Details label="Rename faculty">
                <ActionForm action={saveFaculty.bind(null, faculty.id)} className="flex flex-wrap items-start gap-2">
                  <Input name="name" defaultValue={faculty.name} aria-label="Faculty name" required maxLength={160} className="min-w-52 flex-1" />
                  <FormButton>Save</FormButton>
                </ActionForm>
              </Details>
              <ul className="mt-3 divide-y divide-border/60 border-t border-border/60">
                {list.length === 0 && <li className="py-3 text-sm text-muted-foreground">No programs in this faculty.</li>}
                {list.map((x) => (
                  <li key={x.id} className="py-3">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold">
                          {x.degree_title} {x.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {x.duration_years} years · {counts.get(x.id)?.students ?? 0} students · {counts.get(x.id)?.alumni ?? 0} alumni
                        </p>
                      </div>
                      <Toggle checked={x.is_active} label={`${x.name} active`} action={setActive.bind(null, "departments", x.id)} />
                    </div>
                    <Details label="Edit">
                      <ActionForm action={saveDepartment.bind(null, x.id)} className="space-y-3">
                        <DepartmentFields faculties={faculties} department={x} prefix={x.id} />
                        <p className="text-xs text-muted-foreground">Changing the duration updates every student&apos;s expected graduation.</p>
                        <FormButton size="sm">Save program</FormButton>
                      </ActionForm>
                    </Details>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="space-y-5">
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <Plus className="size-5 text-brand-teal" /> Add a program
          </h2>
          <ActionForm action={addDepartment} resetOnSuccess className="space-y-4">
            <DepartmentFields faculties={faculties.filter((x) => x.is_active)} prefix="new" />
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Offered in</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {(b.data ?? []).map((batch) => (
                  <label key={batch.id} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" name="batches" value={batch.id} className="size-4 accent-[#7A1F2B]" /> {batch.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <FormButton className="w-full">Add program</FormButton>
          </ActionForm>
        </section>
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <Building2 className="size-5 text-brand-purple" /> Add a faculty
          </h2>
          <ActionForm action={addFaculty} resetOnSuccess className="space-y-3">
            <Input name="name" placeholder="Faculty name" aria-label="Faculty name" required maxLength={160} />
            <FormButton className="w-full">Add faculty</FormButton>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}

function DepartmentFields({ faculties, department, prefix }: { faculties: Faculty[]; department?: Department; prefix: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <FormField name="name" label="Program name" required className="col-span-2">
        <Input id={`${prefix}-name`} name="name" aria-label="Program name" defaultValue={department?.name} required maxLength={120} placeholder="e.g. Interior Design" />
      </FormField>
      <FormField name="facultyId" label="Faculty" required className="col-span-2">
        <NativeSelect name="facultyId" aria-label="Faculty" defaultValue={department?.faculty_id ?? ""} required>
          <option value="" disabled>
            Choose a faculty
          </option>
          {faculties.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField name="degree" label="Degree">
        <Input name="degree" aria-label="Degree" defaultValue={department?.degree_title ?? "BS"} required maxLength={40} />
      </FormField>
      <FormField name="duration" label="Years">
        <Input name="duration" aria-label="Duration in years" type="number" min={1} max={7} defaultValue={department?.duration_years ?? 4} required />
      </FormField>
    </div>
  );
}

function Details({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="group mt-2">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-xs font-semibold text-primary">
        {label} <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 rounded-xl bg-background/70 p-3">{children}</div>
    </details>
  );
}
