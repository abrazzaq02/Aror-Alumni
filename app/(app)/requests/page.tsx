import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, Send, UserPlus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { academicLabel } from "@/lib/academic";
import { requireChat } from "@/lib/auth";
import type { DirectoryProfile } from "@/lib/types";
import { RequestRow } from "./request-row";

export const metadata: Metadata = { title: "Message Requests" };

interface Row {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
  message: string | null;
  created_at: string;
}

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { supabase, user } = await requireChat();
  const sentTab = tab === "sent";

  const { data } = await supabase
    .from("connection_requests")
    .select("id,sender_id,receiver_id,status,message,created_at")
    .eq(sentTab ? "sender_id" : "receiver_id", user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as Row[];

  const otherIds = rows.map((r) => (sentTab ? r.receiver_id : r.sender_id));
  const { data: people } = otherIds.length
    ? await supabase.from("alumni_directory").select("*").in("id", otherIds)
    : { data: [] };
  const byId = new Map(((people ?? []) as DirectoryProfile[]).map((p) => [p.id, p]));

  const [{ count: incoming }, { count: sent }] = await Promise.all([
    supabase.from("connection_requests").select("id", { count: "exact", head: true }).eq("receiver_id", user.id).eq("status", "pending"),
    supabase.from("connection_requests").select("id", { count: "exact", head: true }).eq("sender_id", user.id).eq("status", "pending"),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={UserPlus} title="Message Requests" description="Accept a request to open the chat. Nobody can message you before you accept." color="#EC4899" />
      <div className="mb-5 inline-flex rounded-xl bg-beige p-1">
        <TabLink href="/requests" active={!sentTab} icon={Inbox} label="Received" count={incoming ?? 0} />
        <TabLink href="/requests?tab=sent" active={sentTab} icon={Send} label="Sent" count={sent ?? 0} />
      </div>

      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((r) => {
            const otherId = sentTab ? r.receiver_id : r.sender_id;
            const p = byId.get(otherId);
            return (
              <RequestRow
                key={r.id}
                requestId={r.id}
                direction={sentTab ? "sent" : "received"}
                message={r.message}
                createdAt={r.created_at}
                person={{
                  id: otherId,
                  name: p?.full_name ?? "Member",
                  avatar: p?.avatar_url ?? null,
                  subtitle: p ? [academicLabel(p.academic_status, p.academic_year), p.batch_name, p.department, p.current_job].filter(Boolean).join(" · ") : "",
                }}
              />
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={sentTab ? Send : Inbox}
          color="#EC4899"
          title={sentTab ? "No pending sent requests" : "No new message requests"}
          description={
            sentTab
              ? "Requests you send will appear here until they're answered."
              : "When someone wants to message you, the request appears here."
          }
          action={
            <Button asChild>
              <Link href="/alumni">Find alumni to message</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

function TabLink({
  href,
  active,
  icon: Icon,
  label,
  count,
}: {
  href: string;
  active: boolean;
  icon: typeof Inbox;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${active ? "bg-white shadow-soft" : "text-muted-foreground hover:text-foreground"}`}
    >
      <Icon className="size-4" /> {label}
      {count > 0 && <span className="rounded-full bg-primary/10 px-1.5 text-xs text-primary">{count}</span>}
    </Link>
  );
}
