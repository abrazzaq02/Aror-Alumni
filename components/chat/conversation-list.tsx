"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, CheckCheck, ChevronRight, Inbox, MessageCircle, Search } from "lucide-react";
import { OnlineAvatar } from "@/components/online-avatar";
import { useRealtime } from "@/components/shell/realtime-provider";
import { createClient } from "@/lib/supabase/client";
import type { ConversationSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LocalTime } from "@/components/local-time";

export function ConversationList({ initial }: { initial: ConversationSummary[] }) {
  const supabase = createClient();
  const pathname = usePathname();
  const { userId, online, counts } = useRealtime();
  const [items, setItems] = useState(initial);
  const [q, setQ] = useState("");

  const reload = useCallback(async () => {
    const { data } = await supabase.rpc("get_my_conversations");
    if (data) setItems(data as ConversationSummary[]);
  }, [supabase]);

  useEffect(() => {
    const ch = supabase
      .channel(`conv-list-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => reload())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_participants" }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [supabase, userId, reload]);

  // re-sync when navigating between chats (unread counts change)
  useEffect(() => {
    const t = setTimeout(reload, 300);
    return () => clearTimeout(t);
  }, [pathname, reload]);

  const filtered = items.filter((c) => c.other_full_name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/60 p-4">
        <h2 className="mb-3 text-center font-semibold">Chats</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search conversations"
            className="h-9 w-full rounded-lg border border-border bg-background/60 pl-9 pr-3 text-sm outline-none focus:border-primary/40"
          />
        </div>
      </div>
      <Link href="/requests" className="flex items-center gap-3 border-b border-border/60 px-4 py-3 text-sm font-semibold hover:bg-background/70">
        <Inbox className="size-5 text-brand-teal" />
        <span className="flex-1">Message requests</span>
        {counts.requests > 0 && (
          <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{counts.requests}</span>
        )}
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
      <ul className="flex-1 overflow-y-auto scrollbar-thin">
        {filtered.length === 0 && (
          <li className="flex flex-col items-center px-6 py-14 text-center text-sm text-muted-foreground">
            <MessageCircle className="mb-3 size-10 text-brand-green/60" />
            {items.length ? "No conversations match." : "No conversations yet. Send a message request to an alumni member to start."}
          </li>
        )}
        {filtered.map((c) => {
          const active = pathname === `/messages/${c.conversation_id}`;
          const mine = c.last_message_sender === userId;
          const unread = Number(c.unread_count);
          return (
            <li key={c.conversation_id}>
              <Link
                href={`/messages/${c.conversation_id}`}
                className={cn(
                  "flex items-start gap-3 border-b border-border/40 px-4 py-3.5 transition-colors",
                  active ? "bg-brand-teal/8" : "hover:bg-background/70",
                )}
              >
                <OnlineAvatar userId={c.other_user_id} name={c.other_full_name} src={c.other_avatar_url} className="size-11" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={cn("truncate text-sm", unread ? "font-bold" : "font-semibold")}>{c.other_full_name}</p>
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                      {mine && <CheckCheck className="size-3.5 text-brand-teal" />}
                      <LocalTime date={c.last_message_at} kind="chat" />
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p className={cn("line-clamp-2 flex-1 text-xs", unread ? "font-semibold text-foreground" : "text-muted-foreground")}>
                      {!c.can_message
                        ? "Connection removed"
                        : c.last_message_preview
                          ? `${mine ? "You: " : ""}${c.last_message_preview}`
                          : online.has(c.other_user_id)
                            ? "Online now — say hello 👋"
                            : "Say hello 👋"}
                    </p>
                    {unread > 0 && (
                      <span className="grid min-w-5 place-items-center rounded-full bg-brand-teal px-1.5 text-[10px] font-bold text-white">
                        {unread}
                      </span>
                    )}
                    {!unread && mine && !c.last_message_preview && <Check className="size-3" />}
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
