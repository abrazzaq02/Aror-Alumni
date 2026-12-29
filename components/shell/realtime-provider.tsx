"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { notificationBody } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/client";
import type { Message, Notification } from "@/lib/types";

interface Counts {
  notifications: number;
  messages: number;
  requests: number;
}

interface RealtimeContextValue {
  userId: string;
  online: Set<string>;
  counts: Counts;
  refreshCounts: () => Promise<void>;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside RealtimeProvider");
  return ctx;
}

export function useIsOnline(userId?: string | null) {
  const ctx = useContext(RealtimeContext);
  return !!(userId && ctx?.online.has(userId));
}

export function RealtimeProvider({
  userId,
  chat,
  initialCounts,
  children,
}: {
  userId: string;
  chat: boolean;
  initialCounts: Counts;
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<Counts>(initialCounts);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const refreshCounts = useCallback(async () => {
    const [n, m, r] = await Promise.all([
      supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
      supabase.rpc("get_unread_message_count"),
      supabase
        .from("connection_requests")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", userId)
        .eq("status", "pending"),
    ]);
    setCounts({
      notifications: n.count ?? 0,
      messages: Number(m.data ?? 0),
      requests: r.count ?? 0,
    });
  }, [supabase, userId]);

  // refresh counters on navigation
  useEffect(() => {
    const t = setTimeout(refreshCounts, 400);
    return () => clearTimeout(t);
  }, [pathname, refreshCounts]);

  // presence + live events
  useEffect(() => {
    // Online status is shared between members who can chat: the channel is private and
    // the database decides who may join it.
    let closed = false;
    const presence = chat ? supabase.channel("online-users", { config: { private: true, presence: { key: userId } } }) : null;
    if (presence) {
      presence.on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(presence.presenceState()))));
      supabase.realtime.setAuth().then(() => {
        if (closed) return;
        presence.subscribe(async (status) => {
          if (status === "SUBSCRIBED") await presence.track({ online_at: new Date().toISOString() });
        });
      });
    }

    const events = supabase
      .channel(`user-events-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const n = payload.new as Notification;
          // The open conversation marks its own notification as read.
          if (n.link && n.link === pathRef.current) return;
          setCounts((c) => ({ ...c, notifications: c.notifications + 1 }));
          if (n.type === "new_message") return; // the message itself shows a toast
          toast(n.title, {
            description: notificationBody(n) ?? undefined,
            action: n.link ? { label: "View", onClick: () => router.push(n.link!) } : undefined,
          });
          if (/^(connection|account|academic|graduation|alumni)/.test(n.type)) {
            refreshCounts();
            router.refresh();
          }
        },
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const m = payload.new as Message;
        if (m.sender_id === userId) return;
        if (pathRef.current === `/messages/${m.conversation_id}`) return;
        setCounts((c) => ({ ...c, messages: c.messages + 1 }));
        toast("New message", {
          description: m.body.length > 80 ? m.body.slice(0, 80) + "…" : m.body,
          action: { label: "Open", onClick: () => router.push(`/messages/${m.conversation_id}`) },
        });
      })
      .subscribe();

    // keep last_seen fresh for "last seen" labels
    const touch = () => supabase.rpc("touch_last_seen");
    touch();
    const interval = setInterval(touch, 120_000);

    return () => {
      closed = true;
      clearInterval(interval);
      if (presence) supabase.removeChannel(presence);
      supabase.removeChannel(events);
    };
  }, [supabase, userId, chat, router, refreshCounts]);

  const value = useMemo(() => ({ userId, online, counts, refreshCounts }), [userId, online, counts, refreshCounts]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}
