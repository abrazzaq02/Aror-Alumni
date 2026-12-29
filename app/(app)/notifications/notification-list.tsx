"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { BadgeCheck, Ban, Bell, CalendarClock, CheckCheck, Flag, GraduationCap, MessageCircle, School, Trash2, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";
import { deleteNotification, markAllNotificationsRead, markNotificationRead } from "@/app/actions/notifications";
import { useRealtime } from "@/components/shell/realtime-provider";
import { Button } from "@/components/ui/button";
import { notificationBody } from "@/lib/notifications";
import type { Notification } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LocalTime } from "@/components/local-time";

const ICONS: Record<string, { icon: typeof Bell; color: string }> = {
  connection_request: { icon: UserPlus, color: "#EC4899" },
  connection_accepted: { icon: MessageCircle, color: "#22C55E" },
  connection_rejected: { icon: UserX, color: "#64748B" },
  account_approved: { icon: BadgeCheck, color: "#0D9488" },
  account_reactivated: { icon: BadgeCheck, color: "#0D9488" },
  account_rejected: { icon: UserX, color: "#DC2626" },
  account_suspended: { icon: Ban, color: "#DC2626" },
  account_verified: { icon: BadgeCheck, color: "#3B82F6" },
  academic_status: { icon: School, color: "#3B82F6" },
  graduation_eligible: { icon: CalendarClock, color: "#8B5CF6" },
  graduation_confirmed: { icon: GraduationCap, color: "#0D9488" },
  alumni_activated: { icon: GraduationCap, color: "#0D9488" },
  new_message: { icon: MessageCircle, color: "#22C55E" },
  report_update: { icon: Flag, color: "#F97316" },
  system: { icon: Bell, color: "#F59E0B" },
};

type Op = { type: "read"; id: string } | { type: "readAll" } | { type: "delete"; id: string };

export function NotificationList({ items }: { items: Notification[] }) {
  const router = useRouter();
  const { refreshCounts } = useRealtime();
  const [, start] = useTransition();
  const [list, apply] = useOptimistic(items, (state: Notification[], op: Op) => {
    const now = new Date().toISOString();
    if (op.type === "readAll") return state.map((n) => ({ ...n, read_at: n.read_at ?? now }));
    if (op.type === "read") return state.map((n) => (n.id === op.id ? { ...n, read_at: n.read_at ?? now } : n));
    return state.filter((n) => n.id !== op.id);
  });
  const unread = list.filter((n) => !n.read_at).length;

  const act = (op: Op, fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      apply(op);
      const res = await fn();
      if (!res.ok) toast.error(res.error);
      await refreshCounts();
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{unread ? `${unread} unread` : "No unread notifications"}</p>
        {unread > 0 && (
          <Button variant="ghost" size="sm" onClick={() => act({ type: "readAll" }, markAllNotificationsRead)}>
            <CheckCheck /> Mark all as read
          </Button>
        )}
      </div>
      <ul className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
        {list.map((n) => {
          const meta = ICONS[n.type] ?? ICONS.system;
          const Icon = meta.icon;
          const content = (
            <>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${meta.color}1c`, color: meta.color }}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm", !n.read_at ? "font-bold" : "font-medium")}>{n.title}</p>
                {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{notificationBody(n)}</p>}
                <p className="mt-1 text-[11px] text-muted-foreground"><LocalTime date={n.created_at} /></p>
              </div>
            </>
          );
          return (
            <li key={n.id} className={cn("group flex items-start gap-2 border-b border-border/50 last:border-0", !n.read_at && "bg-brand-orange/[0.05]")}>
              {n.link ? (
                <Link href={n.link} onClick={() => !n.read_at && act({ type: "read", id: n.id }, () => markNotificationRead(n.id))} className="flex flex-1 items-start gap-3 p-4">
                  {content}
                </Link>
              ) : (
                <button onClick={() => act({ type: "read", id: n.id }, () => markNotificationRead(n.id))} className="flex flex-1 items-start gap-3 p-4 text-left cursor-pointer">
                  {content}
                </button>
              )}
              <div className="flex items-center gap-1 p-3">
                {!n.read_at && <span className="size-2.5 rounded-full bg-brand-orange" aria-label="Unread" />}
                <button
                  onClick={() => act({ type: "delete", id: n.id }, () => deleteNotification(n.id))}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                  aria-label="Delete notification"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
