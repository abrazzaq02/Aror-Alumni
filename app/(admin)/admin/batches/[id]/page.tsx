import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { setBatchProgram } from "@/app/actions/students";
import { Toggle } from "@/components/admin/toggle";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import type { Batch } from "@/lib/types";
import { BatchForm } from "../batch-form";

export const metadata: Metadata = { title: "Edit batch" };

interface DepartmentRow {
  id: string;
  name: string;
  degree_title: string;
  duration_years: number;
  faculties: { name: string } | null;
}

export default async function EditBatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const [{ data: batch }, { data: departments }, { data: links }] = await Promise.all([
    supabase.from("batches").select("*").eq("id", id).maybeSingle<Batch>(),
    supabase.from("departments").select("id,name,degree_title,duration_years,faculties(name)").eq("is_active", true).order("name"),
    supabase.from("batch_departments").select("department_id,is_active").eq("batch_id", id),
  ]);
  if (!batch) notFound();
  const enabled = new Set((links ?? []).filter((l) => l.is_active).map((l) => l.department_id as string));
  const rows = (departments ?? []) as unknown as DepartmentRow[];
  const faculties = [...new Set(rows.map((d) => d.faculties?.name ?? "Other"))].sort();

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm">
        <Link href="/admin/batches">
          <ArrowLeft /> All batches
        </Link>
      </Button>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="text-lg font-bold">Programs in {batch.name}</h2>
          <p className="mb-4 text-sm text-muted-foreground">Turn off the programs this batch does not offer. Students already in a program keep it.</p>
          {faculties.map((f) => (
            <div key={f} className="mb-4 last:mb-0">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{f}</h3>
              <ul className="divide-y divide-border/60">
                {rows
                  .filter((d) => (d.faculties?.name ?? "Other") === f)
                  .map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-sm">
                        <strong className="font-semibold">
                          {d.degree_title} {d.name}
                        </strong>{" "}
                        <span className="text-muted-foreground">· {d.duration_years} years</span>
                      </span>
                      <Toggle checked={enabled.has(d.id)} label={`${d.name} in ${batch.name}`} action={setBatchProgram.bind(null, batch.id, d.id)} />
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
        <section className="h-fit rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-4 font-bold">Batch details</h2>
          <BatchForm batch={batch} />
        </section>
      </div>
    </div>
  );
}
