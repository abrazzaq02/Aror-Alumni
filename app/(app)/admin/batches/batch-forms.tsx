"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { GraduationCap, Plus } from "lucide-react";
import { toast } from "sonner";
import { createBatch, toggleBatch } from "@/app/actions/admin";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BATCH_COLORS } from "@/lib/constants";

export function CreateBatchForm() {
  const [state, action] = useActionState(createBatch, null);
  const [color, setColor] = useState(BATCH_COLORS[0]);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="h-fit space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
      <h2 className="flex items-center gap-2 font-bold">
        <Plus className="size-5 text-brand-blue" /> Add a new batch
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="season">Season</Label>
          <NativeSelect id="season" name="season" defaultValue="Fall">
            <option>Spring</option>
            <option>Fall</option>
            <option>Summer</option>
            <option>Winter</option>
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="year">Year</Label>
          <Input id="year" name="year" type="number" min={1990} max={2100} defaultValue={new Date().getFullYear()} required />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Cap color</Label>
        <input type="hidden" name="color" value={color} />
        <div className="flex flex-wrap items-center gap-2">
          {BATCH_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`size-8 rounded-full ring-offset-2 transition-transform hover:scale-110 cursor-pointer ${color === c ? "ring-2 ring-charcoal" : ""}`}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
            />
          ))}
          <GraduationCap className="ml-2 size-7" style={{ color }} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea id="description" name="description" rows={2} maxLength={500} placeholder="Graduating class of …" />
      </div>
      <FormMessage error={state?.ok === false ? state.error : undefined} />
      <SubmitButton className="w-full" pendingText="Creating…">
        <Plus /> Create batch
      </SubmitButton>
    </form>
  );
}

export function BatchToggle({ batchId, active }: { batchId: string; active: boolean }) {
  const [value, setValue] = useState(active);
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
      {value ? "Visible" : "Hidden"}
      <Switch
        checked={value}
        disabled={pending}
        onCheckedChange={(v) =>
          start(async () => {
            const res = await toggleBatch(batchId, v);
            if (res.ok) {
              setValue(v);
              toast.success(res.message);
            } else toast.error(res.error);
          })
        }
      />
    </label>
  );
}
