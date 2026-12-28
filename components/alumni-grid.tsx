import Link from "next/link";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { AlumniCard } from "@/components/alumni-card";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getConnectionMap } from "@/lib/connections";
import { PAGE_SIZE } from "@/lib/constants";
import { likePattern } from "@/lib/search";
import type { DirectoryProfile } from "@/lib/types";

export interface DirectoryQuery {
  q?: string;
  batch?: string;
  department?: string;
  year?: string;
  profession?: string;
  city?: string;
  page?: string;
}

export async function AlumniGrid({
  supabase,
  userId,
  canConnect,
  query,
  basePath,
  fixedBatchId,
}: {
  supabase: SupabaseClient;
  userId: string;
  canConnect: boolean;
  query: DirectoryQuery;
  basePath: string;
  fixedBatchId?: string;
}) {
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  let req = supabase.from("alumni_directory").select("*", { count: "exact" }).eq("academic_status", "alumni").neq("id", userId);

  const batch = fixedBatchId ?? query.batch;
  if (batch && /^[0-9a-f-]{36}$/i.test(batch)) req = req.eq("batch_id", batch);
  if (query.q) req = req.ilike("full_name", likePattern(query.q));
  if (query.department) req = req.eq("department", query.department.slice(0, 120));
  if (query.year && /^\d{4}$/.test(query.year)) req = req.eq("graduation_year", Number(query.year));
  if (query.profession) req = req.ilike("current_job", likePattern(query.profession));
  if (query.city) req = req.ilike("city", likePattern(query.city));

  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await req.order("full_name").range(from, from + PAGE_SIZE - 1);

  if (error) {
    return <EmptyState icon={SearchX} title="Could not load alumni" description={error.message} color="#DC2626" />;
  }

  const list = (data ?? []) as DirectoryProfile[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const connMap = await getConnectionMap(supabase, userId, canConnect ? list.map((a) => a.id) : []);

  if (!list.length) {
    return (
      <EmptyState
        icon={SearchX}
        title="No alumni found"
        description="Try a different name or remove some filters."
        action={
          <Button asChild variant="outline">
            <Link href={basePath}>Reset search</Link>
          </Button>
        }
      />
    );
  }

  const pageHref = (p: number) => {
    const sp = new URLSearchParams(Object.entries(query).filter(([k, v]) => v && k !== "page") as [string, string][]);
    if (p > 1) sp.set("page", String(p));
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Showing <strong className="text-foreground">{list.length}</strong> of <strong className="text-foreground">{total}</strong> alumni
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((a) => (
          <AlumniCard key={a.id} alum={a} currentUserId={userId} canConnect={canConnect} connection={connMap.get(a.id) ?? null} />
        ))}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : ""}>
            <Link href={pageHref(page - 1)}>
              <ChevronLeft /> Prev
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button asChild variant="outline" size="sm" className={page >= pages ? "pointer-events-none opacity-50" : ""}>
            <Link href={pageHref(page + 1)}>
              Next <ChevronRight />
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
