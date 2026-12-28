import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Pencil, Plus } from "lucide-react";
import { toggleBatch } from "@/app/actions/admin";
import { Toggle } from "@/components/admin/toggle";
import { BatchCap } from "@/components/batch-cap";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import type { Batch } from "@/lib/types";
import { BatchForm } from "./batch-form";

export const metadata: Metadata = { title: "Manage batches" };

export default async function AdminBatchesPage() {
  const { supabase } = await requireAdmin();
  const [{ data, error }, { data: stats }, { data: links }] = await Promise.all([
    supabase.from("batches").select("*").order("year", { ascending: false }).order("name"),
    supabase.rpc("get_admin_stats"),
    supabase.from("batch_departments").select("batch_id").eq("is_active", true),
  ]);
  if (error) throw new Error("Could not load the batches. Please try again.");
  const batches = (data ?? []) as Batch[];
  const counts = new Map(
    ((stats?.by_batch ?? []) as { id: string; students: number; alumni: number }[]).map((b) => [b.id, b]),
  );
  const programs = (id: string) => (links ?? []).filter((l) => l.batch_id === id).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="space-y-3">
        {batches.length ? (
          batches.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
              <BatchCap color={b.color} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{b.name}</p>
                <p className="text-xs text-muted-foreground">
                  {counts.get(b.id)?.students ?? 0} students · {counts.get(b.id)?.alumni ?? 0} alumni · {programs(b.id)} programs
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/batches/${b.id}`}>
                  <Pencil /> Edit and programs
                </Link>
              </Button>
              <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                {b.is_active ? "Active" : "Inactive"}
                <Toggle checked={b.is_active} label={`${b.name} active`} action={toggleBatch.bind(null, b.id)} />
              </label>
            </div>
          ))
        ) : (
          <EmptyState icon={GraduationCap} title="No batches" description="Create the first batch using the form." color="#3B82F6" />
        )}
      </section>
      <section className="h-fit rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <h2 className="flex items-center gap-2 font-bold">
          <Plus className="size-5 text-brand-blue" /> Add a new batch
        </h2>
        <p className="mb-4 mt-1 text-xs text-muted-foreground">It starts with the same programs as the latest batch.</p>
        <BatchForm />
      </section>
    </div>
  );
}
