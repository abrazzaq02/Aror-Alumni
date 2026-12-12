import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap, Users } from "lucide-react";
import { BatchCap } from "@/components/batch-cap";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireApproved } from "@/lib/auth";
import type { Batch } from "@/lib/types";

export const metadata: Metadata = { title: "Batch Community" };

export default async function BatchesPage() {
  const { supabase, profile } = await requireApproved();
  const { data } = await supabase.rpc("get_batches_with_counts");
  const batches = ((data ?? []) as Batch[]).filter((b) => b.is_active);

  return (
    <div>
      <PageHeader
        icon={GraduationCap}
        title="Batch Community"
        description="Every graduating class has its own home. Find your batchmates."
        color="#3B82F6"
      />
      {batches.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {batches.map((b, i) => {
            const mine = b.id === profile.batch_id;
            return (
              <Link
                key={b.id}
                href={`/batches/${b.slug}`}
                className="group relative overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift animate-fade-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="absolute -right-10 -top-10 size-36 rounded-full transition-transform duration-500 group-hover:scale-150" style={{ backgroundColor: `${b.color}14` }} />
                <div className="relative flex items-start justify-between">
                  <BatchCap color={b.color} className="size-16 rounded-2xl" iconClassName="size-8" />
                  {mine && (
                    <span className="rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ backgroundColor: b.color }}>
                      Your batch
                    </span>
                  )}
                </div>
                <p className="relative mt-5 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Graduation batch</p>
                <h2 className="relative font-display text-2xl font-semibold">{b.name}</h2>
                {b.description && <p className="relative mt-1 line-clamp-2 text-sm text-muted-foreground">{b.description}</p>}
                <div className="relative mt-5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Users className="size-4" style={{ color: b.color }} /> {b.member_count ?? 0} members
                  </span>
                  <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" style={{ color: b.color }} />
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={GraduationCap} title="No batches yet" description="An administrator will add batches soon." color="#3B82F6" />
      )}
    </div>
  );
}
