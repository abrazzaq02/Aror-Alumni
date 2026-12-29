"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { confirmGraduation } from "@/app/actions/students";
import { ActionButton } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Before the policy date an admin must enter the real graduation date (an exception). */
export function ConfirmGraduation({ userId, name, reached, today }: { userId: string; name: string; reached: boolean; today: string }) {
  const [date, setDate] = useState("");
  return (
    <div className="space-y-2">
      {!reached && (
        <>
          <p className="text-xs text-muted-foreground">
            The policy date is not reached. For an exceptional case, enter the actual graduation date.
          </p>
          <Label htmlFor="actualDate">Graduated on</Label>
          <Input id="actualDate" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </>
      )}
      <ActionButton
        className="w-full"
        variant="teal"
        disabled={!reached && !date}
        confirmText={`Confirm that ${name} has graduated? They move from Community and Networking to Alumni.`}
        action={() => confirmGraduation([userId], reached ? undefined : date)}
      >
        <GraduationCap /> Confirm graduation
      </ActionButton>
    </div>
  );
}
