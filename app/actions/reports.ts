"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(5, "Please describe the issue (at least 5 characters)").max(1000),
  conversationId: z.string().uuid().nullish(),
  messageId: z.string().uuid().nullish(),
});

/** Report a profile, one message or a conversation. Admins only ever see what was reported. */
export async function reportUser(
  userId: string,
  reason: string,
  target?: { conversationId?: string; messageId?: string },
): Promise<ActionResult> {
  const parsed = schema.safeParse({ userId, reason, ...target });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_user", {
    p_user: parsed.data.userId,
    p_reason: parsed.data.reason,
    p_conversation: parsed.data.conversationId ?? null,
    p_message: parsed.data.messageId ?? null,
  });
  if (error) return { ok: false, error: error.code === "P0001" ? error.message : "Could not submit the report." };
  return { ok: true, message: "Report submitted. Our admins will review it." };
}

export async function setBlocked(userId: string, blocked: boolean): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(userId).success) return { ok: false, error: "Invalid user" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_block", { p_user: userId, p_block: blocked });
  if (error) return { ok: false, error: "Could not update the block. Please try again." };
  revalidatePath("/", "layout");
  return { ok: true, message: blocked ? "Blocked. You will not receive messages from this person." : "Unblocked." };
}
