"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(5, "Please describe the issue (at least 5 characters)").max(1000),
});

export async function reportUser(userId: string, reason: string): Promise<ActionResult> {
  const parsed = schema.safeParse({ userId, reason });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    reported_user_id: parsed.data.userId,
    reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: "Could not submit the report." };
  return { ok: true, message: "Report submitted. Our admins will review it." };
}
