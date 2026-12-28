import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatWindow } from "@/components/chat/chat-window";
import { requireAlumni } from "@/lib/auth";
import type { ConversationSummary, Message } from "@/lib/types";

export const metadata: Metadata = { title: "Chat" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await requireAlumni();

  // RLS guarantees only participants can see the conversation or its messages.
  const { data: convs } = await supabase.rpc("get_my_conversations");
  const conv = ((convs ?? []) as ConversationSummary[]).find((c) => c.conversation_id === id);
  if (!conv) notFound();

  const [{ data: messages }, { data: other }, { data: block }] = await Promise.all([
    supabase.from("messages").select("id,conversation_id,sender_id,body,created_at").eq("conversation_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("conversation_participants").select("last_read_at").eq("conversation_id", id).neq("user_id", user.id).maybeSingle(),
    supabase.from("user_blocks").select("blocked_id").eq("blocked_id", conv.other_user_id).maybeSingle(),
  ]);
  await supabase.rpc("mark_conversation_read", { p_conversation: id });

  return (
    <ChatWindow
      key={id}
      conversationId={id}
      me={user.id}
      other={{ id: conv.other_user_id, name: conv.other_full_name, avatar: conv.other_avatar_url, lastSeen: conv.other_last_seen_at }}
      canMessage={conv.can_message}
      blocked={!!block}
      initialMessages={((messages ?? []) as Message[]).reverse()}
      initialOtherReadAt={other?.last_read_at ?? null}
    />
  );
}
