import type { Metadata } from "next";
import Link from "next/link";
import { Flag } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth";
import { cn, timeAgo } from "@/lib/utils";
import { ReportActions } from "./report-actions";

export const metadata: Metadata = { title: "Reports" };

interface ReportRow {
  id: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  admin_note: string | null;
  created_at: string;
  reporter: { id: string; full_name: string; email: string } | null;
  reported: { id: string; full_name: string; email: string; status: string } | null;
}

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "open" } = await searchParams;
  const { supabase } = await requireAdmin();
  let req = supabase
    .from("reports")
    .select(
      "id,reason,status,admin_note,created_at, reporter:profiles!reports_reporter_id_fkey(id,full_name,email), reported:profiles!reports_reported_user_id_fkey(id,full_name,email,status)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (["open", "resolved", "dismissed"].includes(status)) req = req.eq("status", status);
  const { data, error } = await req;
  const reports = (data ?? []) as unknown as ReportRow[];

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5">
        {["open", "resolved", "dismissed", "all"].map((s) => (
          <Link
            key={s}
            href={`/admin/reports?status=${s}`}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold capitalize",
              status === s ? "bg-primary text-white" : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </Link>
        ))}
      </div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {reports.length ? (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <p className="text-sm">
                    <strong>{r.reporter?.full_name ?? "Unknown"}</strong> reported{" "}
                    <strong className="text-destructive">{r.reported?.full_name ?? "Unknown"}</strong>
                    <span className="text-muted-foreground"> · {timeAgo(r.created_at)}</span>
                  </p>
                  <p className="rounded-xl bg-background p-3 text-sm">{r.reason}</p>
                  {r.admin_note && <p className="text-xs text-muted-foreground">Admin note: {r.admin_note}</p>}
                  <div className="flex gap-2">
                    <Badge variant={r.status === "open" ? "warning" : r.status === "resolved" ? "success" : "secondary"}>{r.status}</Badge>
                    {r.reported && <Badge variant="outline">Reported user: {r.reported.status}</Badge>}
                  </div>
                </div>
                {r.status === "open" && r.reported && <ReportActions reportId={r.id} reportedUserId={r.reported.id} reportedStatus={r.reported.status} />}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Flag} color="#DC2626" title="No reports" description="Reports submitted by alumni will appear here." />
      )}
    </div>
  );
}
