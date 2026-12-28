"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Ban, Check, CheckCheck, CircleCheck, Flag, Loader2, Lock, MoreVertical, SendHorizontal, Smile } from "lucide-react";
import { toast } from "sonner";
import { setBlocked } from "@/app/actions/reports";
import { OnlineAvatar } from "@/components/online-avatar";
import { ReportDialog } from "@/components/report-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsOnline, useRealtime } from "@/components/shell/realtime-provider";
import { createClient } from "@/lib/supabase/client";
import type { Message } from "@/lib/types";
import { cn, dayLabel } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { LocalTime } from "@/components/local-time";

const EMOJIS = ["😀", "😂", "😊", "😍", "👍", "🙏", "🎉", "🎓", "❤️", "🔥", "👋", "😅"];

type ChatMessage = Message & { pending?: boolean; failed?: boolean };

export function ChatWindow({
  conversationId,
  me,
  other,
  canMessage,
  blocked,
  initialMessages,
  initialOtherReadAt,
}: {
  conversationId: string;
  me: string;
  other: { id: string; name: string; avatar: string | null; lastSeen: string | null };
  canMessage: boolean;
  blocked: boolean;
  initialMessages: Message[];
  initialOtherReadAt: string | null;
}) {
  const supabase = createClient();
  const router = useRouter();
  const { refreshCounts } = useRealtime();
  const isOnline = useIsOnline(other.id);
  const hydrated = useHydrated();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [otherReadAt, setOtherReadAt] = useState(initialOtherReadAt);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(initialMessages.length >= 50);
  const [otherTyping, setOtherTyping] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [reporting, setReporting] = useState<{ messageId?: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastTypingSent = useRef(0);
  const stickToBottom = useRef(true);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useLayoutEffect(() => {
    if (stickToBottom.current) scrollToBottom(messages.length > initialMessages.length);
  }, [messages, scrollToBottom, initialMessages.length]);

  const markRead = useCallback(async () => {
    await supabase.rpc("mark_conversation_read", { p_conversation: conversationId });
    refreshCounts();
  }, [supabase, conversationId, refreshCounts]);

  // Realtime: new messages, read receipts, typing indicator
  useEffect(() => {
    const channel = supabase
      .channel(`chat-${conversationId}`, { config: { private: true } })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((p) => p.id === m.id)) return prev;
            return [...prev, m];
          });
          if (m.sender_id !== me) {
            setOtherTyping(false);
            if (document.visibilityState === "visible") markRead();
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversation_participants",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as { user_id: string; last_read_at: string };
          if (row.user_id === other.id) setOtherReadAt(row.last_read_at);
        },
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.user_id !== other.id) return;
        setOtherTyping(true);
        clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => setOtherTyping(false), 3000);
      });
    let closed = false;
    supabase.realtime.setAuth().then(() => {
      if (closed) return;
      channel.subscribe();
      channelRef.current = channel;
    });

    const onVisible = () => document.visibilityState === "visible" && markRead();
    document.addEventListener("visibilitychange", onVisible);
    markRead();

    return () => {
      closed = true;
      channelRef.current = null;
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(typingTimeout.current);
      supabase.removeChannel(channel);
    };
  }, [supabase, conversationId, me, other.id, markRead]);

  async function loadOlder() {
    if (!messages.length) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    const { data, error } = await supabase
      .from("messages")
      .select("id,conversation_id,sender_id,body,created_at")
      .eq("conversation_id", conversationId)
      .lt("created_at", messages[0].created_at)
      .order("created_at", { ascending: false })
      .limit(50);
    setLoadingOlder(false);
    if (error) return toast.error("Could not load older messages");
    const older = ((data ?? []) as Message[]).reverse();
    setHasMore(older.length >= 50);
    stickToBottom.current = false;
    setMessages((prev) => [...older, ...prev]);
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - prevHeight;
    });
  }

  async function send() {
    const body = text.trim();
    if (!body || sending || !canMessage) return;
    if (body.length > 4000) return toast.error("Message is too long (max 4000 characters).");

    const tempId = `temp-${crypto.randomUUID()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      conversation_id: conversationId,
      sender_id: me,
      body,
      created_at: new Date().toISOString(),
      pending: true,
    };
    stickToBottom.current = true;
    setMessages((prev) => [...prev, optimistic]);
    setText("");
    setSending(true);
    setShowEmoji(false);

    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: me, body })
      .select("id,conversation_id,sender_id,body,created_at")
      .single();
    setSending(false);
    inputRef.current?.focus();

    if (error || !data) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      toast.error(error?.code === "42501" ? "You can no longer message this person." : error?.code === "P0001" ? error.message : "Message failed to send.");
      return;
    }
    setMessages((prev) => {
      const withoutTemp = prev.filter((m) => m.id !== tempId);
      return withoutTemp.some((m) => m.id === data.id) ? withoutTemp : [...withoutTemp, data as Message];
    });
  }

  function onType(v: string) {
    setText(v);
    const now = Date.now();
    if (now - lastTypingSent.current > 2000 && channelRef.current) {
      lastTypingSent.current = now;
      channelRef.current.send({ type: "broadcast", event: "typing", payload: { user_id: me } });
    }
  }

  async function toggleBlock() {
    if (!blocked && !confirm(`Block ${other.name}? Neither of you will be able to message the other.`)) return;
    const res = await setBlocked(other.id, !blocked);
    if (res.ok) toast.success(res.message);
    else toast.error(res.error);
    router.refresh();
  }

  const lastMine = [...messages].reverse().find((m) => m.sender_id === me && !m.pending && !m.failed);
  const seen = !!(lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.created_at));

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
        <Link href="/messages" className="grid size-9 place-items-center rounded-lg hover:bg-background md:hidden" aria-label="Back to chats">
          <ArrowLeft className="size-5" />
        </Link>
        <Link href={`/alumni/${other.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <div className="min-w-0 flex-1 text-center md:text-left">
            <p className="truncate font-semibold">{other.name}</p>
            <p className={cn("text-xs", isOnline ? "text-green-600" : "text-muted-foreground")}>
              {otherTyping ? "typing…" : isOnline ? "Online" : other.lastSeen ? <>Last seen <LocalTime date={other.lastSeen} /></> : "Offline"}
            </p>
          </div>
          <OnlineAvatar userId={other.id} name={other.name} src={other.avatar} className="size-10" />
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger className="grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-background" aria-label="Conversation options">
            <MoreVertical className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setReporting({})}>
              <Flag /> Report conversation
            </DropdownMenuItem>
            <DropdownMenuItem variant={blocked ? "default" : "destructive"} onClick={toggleBlock}>
              {blocked ? <CircleCheck /> : <Ban />} {blocked ? "Unblock" : "Block"} {other.name.split(" ")[0]}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <ReportDialog
        open={!!reporting}
        onOpenChange={(open) => !open && setReporting(null)}
        userId={other.id}
        title={reporting?.messageId ? "Report this message" : "Report this conversation"}
        description={
          reporting?.messageId
            ? "The admins will see this message and nothing else from your chat."
            : "The admins will see the latest 30 messages of this chat and nothing else."
        }
        target={reporting?.messageId ? { messageId: reporting.messageId } : { conversationId }}
      />

      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 space-y-1.5 overflow-y-auto bg-[#FFFEFB] px-4 py-5 scrollbar-thin"
      >
        {hasMore && (
          <div className="mb-3 flex justify-center">
            <button
              onClick={loadOlder}
              disabled={loadingOlder}
              className="rounded-full bg-background px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {loadingOlder ? <Loader2 className="size-3.5 animate-spin" /> : "Load older messages"}
            </button>
          </div>
        )}
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <span className="text-4xl">👋</span>
            <p className="mt-2">You&apos;re connected! Say hello to {other.name.split(" ")[0]}.</p>
          </div>
        )}
        {messages.map((m, i) => {
          const mine = m.sender_id === me;
          const prev = messages[i - 1];
          const newDay = hydrated && (!prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString());
          const isLastMine = lastMine?.id === m.id;
          return (
            <Fragment key={m.id}>
              {newDay && (
                <div className="py-3 text-center text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground/80">
                  {dayLabel(m.created_at)}
                </div>
              )}
              <div className={cn("group flex flex-col animate-fade-up", mine ? "items-end" : "items-start")} style={{ animationDuration: "0.25s" }}>
                <div
                  className={cn(
                    "max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm shadow-xs",
                    mine ? "rounded-br-md bg-brand-teal/90 text-white" : "rounded-bl-md bg-[#FAEFC9] text-charcoal",
                    m.pending && "opacity-70",
                    m.failed && "bg-destructive/80",
                  )}
                >
                  {m.body}
                  <span className={cn("ml-2 inline-block translate-y-0.5 text-[10px]", mine ? "text-white/70" : "text-charcoal/50")}>
                    <LocalTime date={m.created_at} kind="clock" />
                  </span>
                </div>
                {!mine && (
                  <button
                    type="button"
                    onClick={() => setReporting({ messageId: m.id })}
                    className="mt-0.5 flex cursor-pointer items-center gap-1 text-[10px] text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-60"
                  >
                    <Flag className="size-3" /> Report
                  </button>
                )}
                {mine && isLastMine && (
                  <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                    {seen ? (
                      <>
                        <CheckCheck className="size-3 text-brand-teal" /> Seen
                      </>
                    ) : (
                      <>
                        <Check className="size-3" /> Delivered
                      </>
                    )}
                  </span>
                )}
                {m.failed && <span className="mt-0.5 text-[10px] text-destructive">Not sent</span>}
              </div>
            </Fragment>
          );
        })}
        {otherTyping && (
          <div className="flex items-center gap-1 pl-1 pt-1">
            {[0, 1, 2].map((d) => (
              <span key={d} className="size-2 animate-bounce rounded-full bg-muted-foreground/50" style={{ animationDelay: `${d * 0.15}s` }} />
            ))}
          </div>
        )}
      </div>

      {/* Composer */}
      {canMessage ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="relative flex items-end gap-2 border-t border-border/60 bg-[#F3FAF9] p-3"
        >
          {showEmoji && (
            <div className="absolute bottom-full right-3 mb-2 grid grid-cols-6 gap-1 rounded-xl border bg-card p-2 shadow-lift">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  className="grid size-9 place-items-center rounded-lg text-xl hover:bg-accent cursor-pointer"
                  onClick={() => {
                    setText((t) => t + e);
                    inputRef.current?.focus();
                  }}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder="Your message"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-transparent bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-teal/40"
            aria-label="Message"
          />
          <button
            type="button"
            onClick={() => setShowEmoji((s) => !s)}
            className="grid size-10 place-items-center rounded-xl text-brand-orange hover:bg-white cursor-pointer"
            aria-label="Insert emoji"
          >
            <Smile className="size-5" />
          </button>
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="grid size-10 place-items-center rounded-xl bg-brand-teal text-white shadow-soft transition-all hover:bg-brand-teal/90 disabled:opacity-40 cursor-pointer"
            aria-label="Send message"
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
          </button>
        </form>
      ) : (
        <div className="flex items-center justify-center gap-2 border-t border-border/60 bg-background/70 p-4 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" />{" "}
          {blocked ? "You blocked this person. Unblock them from the menu above to message again." : "You can no longer message in this conversation."}
        </div>
      )}
    </div>
  );
}
