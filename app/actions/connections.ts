"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const uuid = z.string().uuid();

function clean(message: string) {
  // Turn Postgres exception text into a friendly message
  return message.replace(/^.*?ERROR:\s*/i, "");
}

export async function sendConnectionRequest(receiverId: string, message?: string): Promise<ActionResult> {
  if (!uuid.safeParse(receiverId).success) return { ok: false, error: "Invalid user" };
  const note = (message ?? "").trim().slice(0, 300);
  if (!note) return { ok: false, error: "Write a short message first." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_connection_request", {
    p_receiver: receiverId,
    p_message: note,
  });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath(`/alumni/${receiverId}`);
  revalidatePath("/requests");
  return { ok: true, message: "Message request sent!" };
}

export async function respondConnectionRequest(
  requestId: string,
  accept: boolean,
): Promise<ActionResult<{ conversationId: string | null }>> {
  if (!uuid.safeParse(requestId).success) return { ok: false, error: "Invalid request" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_connection_request", {
    p_request: requestId,
    p_accept: accept,
  });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/requests");
  revalidatePath("/messages");
  revalidatePath("/dashboard");
  return {
    ok: true,
    message: accept ? "Request accepted — you can now chat!" : "Request declined.",
    data: { conversationId: (data as string | null) ?? null },
  };
}

export async function cancelConnection(requestId: string, otherUserId?: string): Promise<ActionResult> {
  if (!uuid.safeParse(requestId).success) return { ok: false, error: "Invalid request" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_connection", { p_request: requestId });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/requests");
  revalidatePath("/messages");
  if (otherUserId) revalidatePath(`/alumni/${otherUserId}`);
  return { ok: true, message: "Done." };
}
