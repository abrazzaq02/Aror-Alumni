import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireOnboarded } from "@/lib/auth";
import type { Notification } from "@/lib/types";
import { NotificationList } from "./notification-list";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { supabase, user } = await requireOnboarded();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const items = (data ?? []) as Notification[];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={Bell} title="Notifications" description="Approvals, graduation, messages and community updates." color="#F97316" />
      {items.length ? (
        <NotificationList items={items} />
      ) : (
        <EmptyState icon={Bell} color="#F97316" title="You're all caught up" description="New notifications will show up here in real time." />
      )}
    </div>
  );
}
