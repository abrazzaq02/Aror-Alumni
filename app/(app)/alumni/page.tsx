import type { Metadata } from "next";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { AlumniGrid, type DirectoryQuery } from "@/components/alumni-grid";
import { DirectoryFilters } from "@/components/directory-filters";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireApproved } from "@/lib/auth";

export const metadata: Metadata = { title: "Alumni Directory" };

export default async function DirectoryPage({ searchParams }: { searchParams: Promise<DirectoryQuery> }) {
  const query = await searchParams;
  const { supabase, user } = await requireApproved();
  const { data: batches } = await supabase.from("batches").select("id,name").eq("is_active", true).order("year", { ascending: false });

  return (
    <div>
      <PageHeader icon={Users} title="Alumni Directory" description="Find and connect with verified Aror alumni." color="#0D9488" />
      <div className="space-y-6">
        <DirectoryFilters batches={batches ?? []} />
        <Suspense key={JSON.stringify(query)} fallback={<GridSkeleton />}>
          <AlumniGrid supabase={supabase} userId={user.id} query={query} basePath="/alumni" />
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
