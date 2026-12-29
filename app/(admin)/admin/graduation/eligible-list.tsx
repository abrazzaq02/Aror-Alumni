"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCheck, PauseCircle } from "lucide-react";
import { confirmGraduation, setGraduationHold } from "@/app/actions/students";
import { ActionButton } from "@/components/action-form";
import { UserAvatar } from "@/components/user-avatar";
import { monthYear } from "@/lib/academic";

export interface EligibleStudent {
  id: string;
  full_name: string;
  avatar_url: string | null;
  registration_number: string | null;
  department: string | null;
  batch_id: string | null;
  expected_graduation_date: string | null;
  graduation_hold_reason: string | null;
  batches: { name: string } | null;
}

export function EligibleList({ students }: { students: EligibleStudent[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const chosen = students.filter((s) => picked.has(s.id)).map((s) => s.id);
  const all = students.length > 0 && chosen.length === students.length;

  if (!students.length) return <p className="py-3 text-sm text-muted-foreground">Nobody is waiting. Students appear here when their graduation date arrives.</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="size-4 accent-[#7A1F2B]"
            checked={all}
            onChange={() => setPicked(all ? new Set() : new Set(students.map((s) => s.id)))}
          />
          Select all
        </label>
        <ActionButton
          size="sm"
          disabled={!chosen.length}
          action={() => confirmGraduation(chosen)}
          confirmText={`Confirm graduation for ${chosen.length} selected? They move from Community and Networking to Alumni.`}
        >
          <CheckCheck /> Confirm selected ({chosen.length})
        </ActionButton>
      </div>
      <ul className="divide-y divide-border/60">
        {students.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-[#7A1F2B]"
              aria-label={`Select ${s.full_name}`}
              checked={picked.has(s.id)}
              onChange={() =>
                setPicked((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(s.id)) next.add(s.id);
                  return next;
                })
              }
            />
            <UserAvatar name={s.full_name} src={s.avatar_url} seed={s.id} />
            <div className="min-w-0 flex-1">
              <Link href={`/admin/users/${s.id}`} className="font-semibold hover:text-primary">
                {s.full_name}
              </Link>
              <p className="text-xs text-muted-foreground">
                {[s.registration_number, s.batches?.name, s.department, monthYear(s.expected_graduation_date)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <ActionButton
              size="sm"
              variant="outline"
              ask={`Why is ${s.full_name} not graduating yet? (kept in the history)`}
              action={(reason) => setGraduationHold(s.id, true, reason)}
            >
              <PauseCircle /> Hold
            </ActionButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
