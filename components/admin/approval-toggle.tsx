"use client";

import { useState, useTransition } from "react";
import { ShieldQuestion } from "lucide-react";
import { toast } from "sonner";
import { setRequireApproval } from "@/app/actions/admin";
import { Switch } from "@/components/ui/switch";

export function ApprovalToggle({ initial }: { initial: boolean }) {
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <section className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <ShieldQuestion className="size-5.5" />
      </span>
      <div className="flex-1">
        <p className="font-bold">Require admin approval for new accounts</p>
        <p className="text-sm text-muted-foreground">
          When on, new accounts stay pending until an admin checks their batch, program and registration number.
        </p>
      </div>
      <Switch
        checked={value}
        disabled={pending}
        onCheckedChange={(v) =>
          start(async () => {
            const res = await setRequireApproval(v);
            if (res.ok) {
              setValue(v);
              toast.success(res.message);
            } else toast.error(res.error);
          })
        }
        aria-label="Require admin approval"
      />
    </section>
  );
}
