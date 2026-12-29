import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { RealtimeProvider } from "@/components/shell/realtime-provider";
import { SidebarNav } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { canChat, isAlumni, isVerified } from "@/lib/access";
import { requireOnboarded } from "@/lib/auth";

// Pages a user waiting for approval can still open.
const PENDING_ALLOWED = ["/dashboard", "/profile", "/settings", "/notifications", "/pending"];
const BLOCKED_ALLOWED = ["/pending"];
const ALUMNI_ONLY = ["/alumni-card"];
const CHAT = ["/messages", "/requests"];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile, role } = await requireOnboarded();
  const path = (await headers()).get("x-pathname") ?? "/dashboard";
  const verified = isVerified(profile);
  const alumni = isAlumni(profile);
  const chat = canChat(profile);
  const within = (pages: string[]) => pages.some((p) => path === p || path.startsWith(`${p}/`));

  if (!verified && !within(profile.status === "pending" ? PENDING_ALLOWED : BLOCKED_ALLOWED)) redirect("/pending");
  if (!alumni && within(ALUMNI_ONLY)) redirect("/dashboard?notice=alumni-only");
  if (!chat && within(CHAT)) redirect("/dashboard");

  const [n, m, r] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    supabase.rpc("get_unread_message_count"),
    supabase
      .from("connection_requests")
      .select("id", { count: "exact", head: true })
      .eq("receiver_id", user.id)
      .eq("status", "pending"),
  ]);

  return (
    <RealtimeProvider
      userId={user.id}
      chat={chat}
      initialCounts={{ notifications: n.count ?? 0, messages: Number(m.data ?? 0), requests: r.count ?? 0 }}
    >
      <div className="flex min-h-dvh">
        <aside className="sticky top-0 hidden h-dvh w-68 shrink-0 border-r border-border/60 bg-beige/70 lg:block">
          <SidebarNav isAdmin={!!role} verified={verified} chat={chat} alumni={alumni} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar name={profile.full_name} email={profile.email} avatarUrl={profile.avatar_url} isAdmin={!!role} verified={verified} chat={chat} alumni={alumni} />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        </div>
      </div>
    </RealtimeProvider>
  );
}
