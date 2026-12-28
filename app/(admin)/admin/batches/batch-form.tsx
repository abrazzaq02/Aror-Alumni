"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { createBatch, updateBatch } from "@/app/actions/admin";
import { ActionForm, FormButton, FormField } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { BATCH_COLORS } from "@/lib/constants";
import type { Batch } from "@/lib/types";

export function BatchForm({ batch }: { batch?: Batch }) {
  const [color, setColor] = useState(batch?.color ?? BATCH_COLORS[0]);
  const [year, setYear] = useState(String(batch?.year ?? new Date().getFullYear()));
  const colors = BATCH_COLORS.includes(color) ? BATCH_COLORS : [color, ...BATCH_COLORS];
  return (
    <ActionForm action={batch ? updateBatch.bind(null, batch.id) : createBatch} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <FormField name="year" label="Enrollment year" required>
          <Input id="year" name="year" type="number" min={1990} max={2100} value={year} onChange={(e) => setYear(e.target.value)} required />
        </FormField>
        <FormField name="season" label="Intake">
          <NativeSelect id="season" name="season" defaultValue={batch?.season ?? "Fall"}>
            <option>Fall</option>
            <option>Spring</option>
            <option>Summer</option>
            <option>Winter</option>
          </NativeSelect>
        </FormField>
      </div>
      <FormField name="name" label="Batch name" required>
        <Input id="name" name="name" key={batch ? "edit" : year} defaultValue={batch?.name ?? `Batch ${year}`} maxLength={60} required />
      </FormField>
      <FormField name="startDate" label="Classes start on" hint="Decides when students move to the next year. Empty = 1 September.">
        <Input id="startDate" name="startDate" type="date" defaultValue={batch?.start_date ?? ""} />
      </FormField>
      <div className="space-y-2">
        <Label>Color</Label>
        <input type="hidden" name="color" value={color} />
        <div className="flex flex-wrap items-center gap-2">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`size-8 cursor-pointer rounded-full ring-offset-2 transition-transform hover:scale-110 ${color === c ? "ring-2 ring-charcoal" : ""}`}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
              aria-pressed={color === c}
            />
          ))}
          <GraduationCap className="ml-2 size-7" style={{ color }} />
        </div>
      </div>
      <FormField name="description" label="Description (optional)">
        <Textarea id="description" name="description" rows={2} maxLength={500} defaultValue={batch?.description ?? ""} />
      </FormField>
      <FormButton className="w-full">{batch ? "Save batch" : "Create batch"}</FormButton>
    </ActionForm>
  );
}
