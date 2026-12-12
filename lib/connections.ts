import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConnectionInfo } from "@/lib/types";

/** Map of other-user-id → connection info for the signed-in user. */
export async function getConnectionMap(supabase: SupabaseClient, userId: string, otherIds: string[]) {
  const map = new Map<string, ConnectionInfo>();
  if (!otherIds.length) return map;
  const ids = otherIds.join(",");
  const { data } = await supabase
    .from("connection_requests")
    .select("id,status,sender_id,receiver_id,responded_at,conversations(id)")
    .or(`and(sender_id.eq.${userId},receiver_id.in.(${ids})),and(receiver_id.eq.${userId},sender_id.in.(${ids}))`);

  for (const row of data ?? []) {
    const other = row.sender_id === userId ? row.receiver_id : row.sender_id;
    const conv = row.conversations as unknown as { id: string } | { id: string }[] | null;
    map.set(other, {
      id: row.id,
      status: row.status,
      sender_id: row.sender_id,
      receiver_id: row.receiver_id,
      responded_at: row.responded_at,
      conversation_id: Array.isArray(conv) ? (conv[0]?.id ?? null) : (conv?.id ?? null),
    });
  }
  return map;
}
