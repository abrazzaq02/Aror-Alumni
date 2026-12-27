import type { Metadata } from "next";
import Link from "next/link";
import { Ban, Flag, Handshake, Hourglass, MessageCircle, UserCheck, UserPen, Users, type LucideIcon } from "lucide-react";
import { ApprovalToggle } from "@/components/admin/approval-toggle";
import { StatusBadge } from "@/components/admin/status-badge";
import { UserActions } from "@/components/admin/user-actions";
import { StatCard } from "@/components/stat-card";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

const COLUMNS =
  "id,full_name,email,avatar_url,degree,department,graduation_year,status,registration_completed,onboarding_completed,created_at";

export default async function AdminOverview() {
  const { supabase, user, role } = await requireAdmin();
  const people = () => supabase.from("profiles").select(COLUMNS).limit(8);
  const [stats, settings, pending, unfinished, accepted, chatRequests] = await Promise.all([
    supabase.rpc("get_admin_stats"),
    supabase.from("app_settings").select("require_admin_approval").eq("id", 1).single(),
    people().eq("status", "pending").eq("onboarding_completed", true).order("created_at"),
    people().eq("onboarding_completed", false).order("created_at", { ascending: false }),
    people().eq("status", "approved").eq("onboarding_completed", true).order("created_at", { ascending: false }),
    supabase.from("connection_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  // An error must not look like "no requests".
  const failed = [stats, settings, pending, unfinished, accepted, chatRequests].find((r) => r.error);
  if (failed) {
    console.error("Admin overview failed to load", failed.error);
    throw new Error("Could not load the admin panel. Please try again.");
  }

  const s = (stats.data ?? {}) as Record<string, number>;
  const registered = s.total_users ?? 0;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Registered" value={registered} color="#F59E0B" hint="Everyone who created an account" />
        <StatCard icon={Hourglass} label="Waiting for approval" value={s.pending ?? 0} color="#F97316" />
        <StatCard icon={UserCheck} label="Accepted" value={s.approved ?? 0} color="#0D9488" />
        <StatCard icon={UserPen} label="Profile not finished" value={registered - (s.onboarded ?? 0)} color="#8B5CF6" />
        <StatCard icon={Ban} label="Rejected or suspended" value={(s.rejected ?? 0) + (s.suspended ?? 0)} color="#DC2626" />
        <StatCard icon={MessageCircle} label="Chat requests waiting" value={chatRequests.count ?? 0} color="#3B82F6" />
        <StatCard icon={Handshake} label="Chat requests accepted" value={s.connections ?? 0} color="#22C55E" />
        <StatCard icon={Flag} label="Open reports" value={s.open_reports ?? 0} color="#EC4899" />
      </div>

      <PeopleList
        icon={Hourglass}
        title="Registration requests"
        empty="Nobody is waiting for approval."
        href="/admin/users?status=pending"
        people={(pending.data ?? []) as Profile[]}
        action={(p) => (
          <UserActions userId={p.id} status={p.status} role={null} isSelf={p.id === user.id} canManageRoles={role === "super_admin"} />
        )}
      />
      <PeopleList
        icon={UserPen}
        title="Registered, profile not finished"
        empty="Everyone has finished their profile."
        href="/admin/users?status=incomplete"
        people={(unfinished.data ?? []) as Profile[]}
        action={(p) => <Badge variant="secondary">{p.registration_completed ? "Must complete profile" : "Sign-up not finished"}</Badge>}
      />
      <PeopleList
        icon={UserCheck}
        title="Accepted alumni"
        empty="Nobody has been accepted yet."
        href="/admin/users?status=approved"
        people={(accepted.data ?? []) as Profile[]}
        action={(p) => <StatusBadge status={p.status} />}
      />

      <ApprovalToggle initial={settings.data?.require_admin_approval ?? true} />
    </div>
  );
}

function PeopleList({
  icon: Icon,
  title,
  empty,
  href,
  people,
  action,
}: {
  icon: LucideIcon;
  title: string;
  empty: string;
  href: string;
  people: Profile[];
  action: (p: Profile) => React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-bold">
          <Icon className="size-5 text-primary" /> {title}
        </h2>
        <Button asChild variant="ghost" size="sm">
          <Link href={href}>View all</Link>
        </Button>
      </div>
      {people.length ? (
        <ul className="divide-y divide-border/60">
          {people.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <UserAvatar name={p.full_name} src={p.avatar_url} seed={p.id} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.full_name || "No name yet"}</p>
                  <p className="text-xs text-muted-foreground">
                    {[p.email, p.department && `${p.degree ?? ""} ${p.department}`.trim(), p.graduation_year && `graduates ${p.graduation_year}`]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    · registered {timeAgo(p.created_at)}
                  </p>
                </div>
              </div>
              {action(p)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}
