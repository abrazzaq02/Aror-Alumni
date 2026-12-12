import type { Metadata } from "next";
import Link from "next/link";
import { Ban, Flag, GraduationCap, Hourglass, MessageCircle, UserCheck, Users, Handshake } from "lucide-react";
import { ApprovalToggle } from "@/components/admin/approval-toggle";
import { UserActions } from "@/components/admin/user-actions";
import { EmptyState } from "@/components/empty-state";
import { StatCard } from "@/components/stat-card";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminOverview() {
  const { supabase, user, role } = await requireAdmin();
  const [{ data: stats }, { data: settings }, { data: pending }] = await Promise.all([
    supabase.rpc("get_admin_stats"),
    supabase.from("app_settings").select("require_admin_approval").eq("id", 1).single(),
    supabase
      .from("profiles")
      .select("id,full_name,email,avatar_url,department,graduation_year,status,created_at")
      .eq("status", "pending")
      .eq("onboarding_completed", true)
      .order("created_at", { ascending: true })
      .limit(8),
  ]);
  const s = (stats ?? {}) as Record<string, number>;
  const pendingList = (pending ?? []) as Profile[];

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Registered users" value={s.total_users ?? 0} color="#F59E0B" hint={`${s.onboarded ?? 0} completed profiles`} />
        <StatCard icon={Hourglass} label="Awaiting approval" value={s.pending ?? 0} color="#F97316" />
        <StatCard icon={UserCheck} label="Approved alumni" value={s.approved ?? 0} color="#0D9488" />
        <StatCard icon={Ban} label="Suspended" value={s.suspended ?? 0} color="#DC2626" hint={`${s.rejected ?? 0} rejected`} />
        <StatCard icon={GraduationCap} label="Batches" value={s.batches ?? 0} color="#3B82F6" />
        <StatCard icon={Flag} label="Open reports" value={s.open_reports ?? 0} color="#EC4899" />
        <StatCard icon={Handshake} label="Connections" value={s.connections ?? 0} color="#8B5CF6" />
        <StatCard icon={MessageCircle} label="Messages sent" value={s.messages ?? 0} color="#22C55E" />
      </div>

      <ApprovalToggle initial={settings?.require_admin_approval ?? true} />

      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold">
            <Hourglass className="size-5 text-brand-orange" /> Pending approvals
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/users?status=pending">View all</Link>
          </Button>
        </div>
        {pendingList.length ? (
          <ul className="divide-y divide-border/60">
            {pendingList.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <UserAvatar name={p.full_name} src={p.avatar_url} seed={p.id} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.full_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.email} · {p.department ?? "—"} · {p.graduation_year ?? "—"} · joined {timeAgo(p.created_at)}
                    </p>
                  </div>
                </div>
                <UserActions userId={p.id} status={p.status} role={null} isSelf={p.id === user.id} canManageRoles={role === "super_admin"} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={UserCheck} color="#0D9488" title="No pending approvals" description="New alumni waiting for verification will appear here." className="border-0 bg-transparent py-8" />
        )}
      </section>
    </div>
  );
}
