import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  GraduationCap,
  Hourglass,
  MessageCircle,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { AlumniCard } from "@/components/alumni-card";
import { EmptyState } from "@/components/empty-state";
import { OnlineAvatar } from "@/components/online-avatar";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { hasCommunityAccess } from "@/lib/access";
import { requireOnboarded } from "@/lib/auth";
import { getConnectionMap } from "@/lib/connections";
import type { DirectoryProfile } from "@/lib/types";
import { timeAgo } from "@/lib/utils";
import { DashboardToasts } from "./dashboard-toasts";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { supabase, user, profile, role } = await requireOnboarded();
  const approved = hasCommunityAccess(profile, !!role);
  const waitingToGraduate = profile.status === "approved" && !approved;
  const firstName = profile.full_name.split(" ")[0] || "there";

  if (!approved) {
    return (
      <div className="space-y-6">
        <DashboardToasts />
        <Hero firstName={firstName} />
        <div className="flex flex-col gap-4 rounded-2xl border border-brand-orange/30 bg-brand-orange/8 p-6 sm:flex-row sm:items-center">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-orange/15 text-brand-orange">
            <Hourglass className="size-7" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold">{waitingToGraduate ? `The community opens for you in ${profile.graduation_year}` : "Your alumni status is awaiting approval"}</h2>
            <p className="text-sm text-muted-foreground">
              {waitingToGraduate
                ? "Your account is approved. The directory, batches and messaging unlock in your graduation year."
                : "An administrator is verifying your alumni status. You'll get a notification as soon as you're approved — then the directory, batches and messaging unlock."}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/profile">Review my profile</Link>
          </Button>
        </div>
      </div>
    );
  }

  const [{ data: stats }, { data: recent }, { data: suggestedRaw }] = await Promise.all([
    supabase.rpc("get_platform_stats"),
    supabase.from("alumni_directory").select("*").neq("id", user.id).order("created_at", { ascending: false }).limit(6),
    supabase
      .from("alumni_directory")
      .select("*")
      .neq("id", user.id)
      .or(
        [profile.batch_id ? `batch_id.eq.${profile.batch_id}` : null, profile.department ? `department.eq."${profile.department}"` : null]
          .filter(Boolean)
          .join(",") || "id.not.is.null",
      )
      .limit(24),
  ]);

  const s = (stats ?? {}) as Record<string, number>;
  const recentList = (recent ?? []) as DirectoryProfile[];
  const candidates = (suggestedRaw ?? []) as DirectoryProfile[];
  const connMap = await getConnectionMap(supabase, user.id, [...new Set([...candidates, ...recentList].map((a) => a.id))]);
  const suggested = candidates.filter((a) => !connMap.has(a.id) || connMap.get(a.id)!.status === "cancelled").slice(0, 3);

  return (
    <div className="space-y-8">
      <DashboardToasts />
      <Hero firstName={firstName} />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total Registered Alumni" value={s.total_alumni ?? 0} color="#F59E0B" />
        <StatCard icon={UserCheck} label="Verified Alumni" value={s.verified_alumni ?? 0} color="#0D9488" />
        <StatCard icon={GraduationCap} label="Available Batches" value={s.batches ?? 0} color="#8B5CF6" />
        <StatCard icon={Clock} label="Pending Chat Requests" value={s.pending_requests ?? 0} color="#3B82F6" hint={`${s.connections ?? 0} connections`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Sparkles className="size-5 text-brand-orange" /> Suggested connections
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/alumni">
                See all <ArrowRight />
              </Link>
            </Button>
          </div>
          {suggested.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {suggested.map((a) => (
                <AlumniCard key={a.id} alum={a} currentUserId={user.id} connection={connMap.get(a.id) ?? null} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={UserPlus}
              title="No suggestions yet"
              description="As more alumni from your batch and department join, they'll show up here."
              action={
                <Button asChild>
                  <Link href="/alumni">Browse the directory</Link>
                </Button>
              }
            />
          )}
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <UserPlus className="size-5 text-brand-teal" /> Recently joined
          </h2>
          {recentList.length ? (
            <ul className="space-y-1">
              {recentList.map((a) => (
                <li key={a.id}>
                  <Link href={`/alumni/${a.id}`} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-background">
                    <OnlineAvatar userId={a.id} name={a.full_name} src={a.avatar_url} className="size-10" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{a.full_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[a.batch_name, a.department].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground">{timeAgo(a.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No other alumni yet — invite your batchmates!</p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/batches">
                <GraduationCap className="text-brand-blue" /> Batches
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/messages">
                <MessageCircle className="text-brand-green" /> Messages
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Hero({ firstName }: { firstName: string }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#5a1520] p-7 text-white shadow-lift sm:p-9 animate-fade-up">
      <div className="absolute -right-16 -top-16 size-64 rounded-full bg-white/5" />
      <div className="absolute -bottom-20 right-24 size-48 rounded-full bg-amber-400/15" />
      <GraduationCap className="absolute right-8 bottom-6 hidden size-28 text-white/10 sm:block" />
      <p className="relative text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">Hello, {firstName} 👋</p>
      <h1 className="relative mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Welcome to Aror Alumni Community
      </h1>
      <p className="relative mt-2 max-w-xl text-white/75">
        Reconnect with batchmates, discover alumni in your field and start meaningful conversations.
      </p>
    </section>
  );
}
