"use client";

import { Ban, CircleCheck } from "lucide-react";
import { setBlocked } from "@/app/actions/reports";
import { ActionButton } from "@/components/action-form";

export function BlockButton({ userId, name, blocked }: { userId: string; name: string; blocked: boolean }) {
  return (
    <ActionButton
      size="sm"
      variant="ghost"
      className="-ml-2 text-muted-foreground"
      confirmText={blocked ? undefined : `Block ${name}? Neither of you will be able to message the other.`}
      action={() => setBlocked(userId, !blocked)}
    >
      {blocked ? <CircleCheck /> : <Ban />} {blocked ? "Unblock" : "Block"}
    </ActionButton>
  );
}
