import { ConversationList } from "@/components/chat/conversation-list";
import { MessagesFrame } from "@/components/chat/messages-frame";
import { requireApproved } from "@/lib/auth";
import type { ConversationSummary } from "@/lib/types";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireApproved();
  const { data } = await supabase.rpc("get_my_conversations");
  return (
    <MessagesFrame list={<ConversationList initial={(data ?? []) as ConversationSummary[]} />}>{children}</MessagesFrame>
  );
}
