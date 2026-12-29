import type { Metadata } from "next";
import Link from "next/link";
import { Ban, Building2, CalendarClock, Flag, GraduationCap, Handshake, Hourglass, MessageCircle, School, UserCheck, UserPen, Users, type LucideIcon } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { ApprovalToggle } from "@/components/admin/approval-toggle";
import { UserActions } from "@/components/admin/user-actions";
import { StatCard } from "@/components/stat-card";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { monthYear } from "@/lib/academic";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

const COLUMNS =
  "id,full_name,email,avatar_url,degree,department,registration_number,academic_status,academic_year,status,registration_completed,onboarding_completed,created_at";

interface Count {
  name: string;
  students: number;
  alumni: number;
}
interface Breakdown {
  by_batch?: Count[];
  by_department?: (Count & { faculty: string })[];
  upcoming?: { batch: string; department: string; date: string; students: number }[];
}

export default async function AdminOverview() {
  const { supabase, user, role } = await requireAdmin();
  const people = () => supabase.from("profiles").select(COLUMNS, { count: "exact" }).limit(8);
  const [stats, settings, pending, unfinished, accepted] = await Promise.all([
    supabase.rpc("get_admin_stats"),
    supabase.from("app_settings").select("require_admin_approval").eq("id", 1).single(),
    people().eq("status", "pending").eq("onboarding_completed", true).order("created_at"),
    people().eq("onboarding_completed", false).neq("id", user.id).order("created_at", { ascending: false }),
    people().eq("status", "approved").eq("onboarding_completed", true).order("created_at", { ascending: false }),
  ]);

  // An error must not look like "no requests".
  const failed = [stats, settings, pending, unfinished, accepted].find((r) => r.error);
  if (failed) {
    console.error("Admin overview failed to load", failed.error);
    throw new Error("Could not load the admin panel. Please try again.");
  }

  const s = (stats.data ?? {}) as Record<string, number>;
  const { by_batch: byBatch = [], by_department: byDepartment = [], upcoming = [] } = (stats.data ?? {}) as Breakdown;
  const byFaculty = [...new Set(byDepartment.map((d) => d.faculty))].map((name) => {
    const list = byDepartment.filter((d) => d.faculty === name);
    return { name, students: list.reduce((n, d) => n + d.students, 0), alumni: list.reduce((n, d) => n + d.alumni, 0) };
  });

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Registered" value={s.total_users ?? 0} color="#F59E0B" hint="Everyone who created an account" />
        <StatCard icon={Hourglass} label="Waiting for approval" value={s.pending ?? 0} color="#F97316" />
        <StatCard icon={School} label="Active students" value={s.active_students ?? 0} color="#3B82F6" />
        <StatCard icon={UserCheck} label="Alumni" value={s.alumni ?? 0} color="#0D9488" />
        <StatCard icon={CalendarClock} label="Eligible for graduation" value={s.eligible ?? 0} color="#8B5CF6" hint="Waiting for confirmation" />
        <StatCard icon={GraduationCap} label="Active batches" value={s.batches ?? 0} color="#22C55E" />
        <StatCard icon={Building2} label="Programs" value={s.departments ?? 0} color="#EC4899" hint={`in ${s.faculties ?? 0} faculties`} />
        <StatCard icon={UserPen} label="Profile not finished" value={unfinished.count ?? 0} color="#64748B" />
        <StatCard icon={Ban} label="Rejected or suspended" value={(s.rejected ?? 0) + (s.suspended ?? 0)} color="#DC2626" />
        <StatCard icon={MessageCircle} label="Message requests waiting" value={s.chat_requests_pending ?? 0} color="#3B82F6" />
        <StatCard icon={Handshake} label="Message requests accepted" value={s.connections ?? 0} color="#22C55E" />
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
        title="Latest verified members"
        empty="Nobody has been verified yet."
        href="/admin/users?status=approved"
        people={(accepted.data ?? []) as Profile[]}
        action={(p) => <AcademicBadges status={p.academic_status} year={p.academic_year} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Breakdown title="By batch" rows={byBatch} />
        <Breakdown title="By faculty" rows={byFaculty} />
        <Breakdown title="By program" rows={byDepartment.filter((d) => d.students + d.alumni > 0)} empty="No verified members yet." />
        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold">Upcoming graduations</h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/graduation">Manage</Link>
            </Button>
          </div>
          {upcoming.length ? (
            <ul className="divide-y divide-border/60 text-sm">
              {upcoming.slice(0, 8).map((u) => (
                <li key={`${u.batch}${u.department}${u.date}`} className="flex justify-between gap-3 py-2">
                  <span>
                    {u.batch} · {u.department}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {monthYear(u.date)} · {u.students}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nobody graduates in the next 12 months.</p>
          )}
        </section>
      </div>

      <ApprovalToggle initial={settings.data?.require_admin_approval ?? true} />
    </div>
  );
}

function Breakdown({ title, rows, empty }: { title: string; rows: Count[]; empty?: string }) {
  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
      <h2 className="mb-2 font-bold">{title}</h2>
      {rows.length ? (
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1 text-left font-semibold">Name</th>
              <th className="py-1 text-right font-semibold">Students</th>
              <th className="py-1 pl-4 text-right font-semibold">Alumni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row" className="py-2 text-left font-medium">
                  {r.name}
                </th>
                <td className="py-2 text-right tabular-nums">{r.students}</td>
                <td className="py-2 pl-4 text-right tabular-nums">{r.alumni}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-muted-foreground">{empty ?? "Nothing here yet."}</p>
      )}
    </section>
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
                  <Link href={`/admin/users/${p.id}`} className="block truncate font-semibold hover:text-primary">
                    {p.full_name || "No name yet"}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {[p.email, p.department && `${p.degree ?? ""} ${p.department}`.trim(), p.registration_number]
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
