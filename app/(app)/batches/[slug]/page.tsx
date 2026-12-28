import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Users } from "lucide-react";
import { AlumniGrid, type DirectoryQuery } from "@/components/alumni-grid";
import { BatchCap } from "@/components/batch-cap";
import { DirectoryFilters } from "@/components/directory-filters";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth";
import { isAlumni } from "@/lib/access";
import { loadFilterOptions } from "@/lib/programs";
import type { Batch } from "@/lib/types";

export const metadata: Metadata = { title: "Batch" };

export default async function BatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<DirectoryQuery>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { supabase, user, profile } = await requireVerified();
  const { data } = await supabase.rpc("get_batches_with_counts");
  const batch = ((data ?? []) as Batch[]).find((b) => b.slug === slug && b.is_active);
  if (!batch) notFound();
  const { departments } = await loadFilterOptions(supabase);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/batches">
          <ArrowLeft /> All batches
        </Link>
      </Button>
      <section
        className="relative overflow-hidden rounded-3xl border border-border/70 p-7 shadow-soft sm:p-9 animate-fade-up"
        style={{ background: `linear-gradient(120deg, ${batch.color}30, ${batch.color}0d 60%, #FFFDF8)` }}
      >
        <div className="absolute inset-0 bg-dots opacity-40" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <BatchCap color={batch.color} className="size-20 rounded-3xl bg-white/70" iconClassName="size-10" />
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Batch</p>
            <h1 className="font-display text-4xl font-semibold tracking-tight">{batch.name}</h1>
            {batch.description && <p className="mt-1 text-muted-foreground">{batch.description}</p>}
          </div>
          <div className="rounded-2xl bg-white/80 px-5 py-4 text-center shadow-soft backdrop-blur">
            <Users className="mx-auto size-5" style={{ color: batch.color }} />
            <p className="mt-1 text-2xl font-bold">{batch.member_count ?? 0}</p>
            <p className="text-xs text-muted-foreground">alumni</p>
          </div>
        </div>
        {profile.batch_id === batch.id && (
          <p className="relative mt-5 inline-block rounded-full px-3 py-1 text-xs font-bold text-white" style={{ backgroundColor: batch.color }}>
            🎓 This is your batch
          </p>
        )}
      </section>

      <DirectoryFilters batches={[]} departments={departments} showBatch={false} />
      <Suspense
        key={JSON.stringify(query)}
        fallback={
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        }
      >
        <AlumniGrid supabase={supabase} userId={user.id} canConnect={isAlumni(profile)} query={query} basePath={`/batches/${batch.slug}`} fixedBatchId={batch.id} />
      </Suspense>
    </div>
  );
}
