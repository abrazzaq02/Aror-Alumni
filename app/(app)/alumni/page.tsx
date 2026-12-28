import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GraduationCap, ListTree, SlidersHorizontal } from "lucide-react";
import { AlumniGrid, type DirectoryQuery } from "@/components/alumni-grid";
import { CommunityTree } from "@/components/community-tree";
import { DirectoryFilters } from "@/components/directory-filters";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isAlumni } from "@/lib/access";
import { requireVerified } from "@/lib/auth";
import { loadFilterOptions } from "@/lib/programs";
import type { TreeNode } from "@/lib/types";

export const metadata: Metadata = { title: "Alumni" };

export default async function AlumniPage({ searchParams }: { searchParams: Promise<DirectoryQuery & { view?: string }> }) {
  const { view, ...query } = await searchParams;
  const { supabase, user, profile, role } = await requireVerified();
  // Filter links (?q=, ?city= …) open the detailed list.
  const detailed = view === "list" || Object.values(query).some(Boolean);

  const header = (
    <PageHeader
      icon={GraduationCap}
      title="Alumni"
      description="Verified graduates, by the batch they enrolled in."
      color="#0D9488"
      actions={
        <Button asChild variant="outline">
          {detailed ? (
            <Link href="/alumni">
              <ListTree /> Browse by batch
            </Link>
          ) : (
            <Link href="/alumni?view=list">
              <SlidersHorizontal /> Filter by job or city
            </Link>
          )}
        </Button>
      }
    />
  );

  if (!detailed) {
    const { data, error } = await supabase.rpc("get_community_tree", { p_kind: "alumni" });
    if (error) throw new Error("Could not load alumni. Please try again.");
    return (
      <div>
        {header}
        <CommunityTree kind="alumni" nodes={(data ?? []) as TreeNode[]} userId={user.id} isAdmin={!!role} myBatchId={profile.batch_id} />
      </div>
    );
  }

  const options = await loadFilterOptions(supabase);
  return (
    <div>
      {header}
      <div className="space-y-6">
        <DirectoryFilters batches={options.batches} departments={options.departments} listParam />
        <Suspense key={JSON.stringify(query)} fallback={<GridSkeleton />}>
          <AlumniGrid supabase={supabase} userId={user.id} canConnect={isAlumni(profile)} query={query} basePath="/alumni" />
        </Suspense>
      </div>
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Skeleton key={i} className="h-72" />
      ))}
    </div>
  );
}
