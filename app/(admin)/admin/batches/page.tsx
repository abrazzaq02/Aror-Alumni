import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { BatchCap } from "@/components/batch-cap";
import { EmptyState } from "@/components/empty-state";
import { requireAdmin } from "@/lib/auth";
import type { Batch } from "@/lib/types";
import { BatchToggle, CreateBatchForm } from "./batch-forms";

export const metadata: Metadata = { title: "Manage batches" };

export default async function AdminBatchesPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.rpc("get_batches_with_counts");
  const batches = (data ?? []) as Batch[];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="space-y-3">
        {batches.length ? (
          batches.map((b) => (
            <div key={b.id} className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
              <BatchCap color={b.color} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{b.name}</p>
                <p className="text-xs text-muted-foreground">
                  /{b.slug} · {b.member_count ?? 0} approved members
                </p>
              </div>
              <BatchToggle batchId={b.id} active={b.is_active} />
            </div>
          ))
        ) : (
          <EmptyState icon={GraduationCap} title="No batches" description="Create the first batch using the form." color="#3B82F6" />
        )}
      </section>
      <CreateBatchForm />
    </div>
  );
}
