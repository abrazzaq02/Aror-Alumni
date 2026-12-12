"use client";

import { useActionState, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { changePasswordAction } from "@/app/actions/auth";
import { FormMessage } from "@/components/form-message";
import { PasswordInput, PasswordStrength } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/types";

export function ChangePasswordForm() {
  const [pw, setPw] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: ActionResult | null, fd: FormData) => {
    const res = await changePasswordAction(prev, fd);
    if (res.ok) {
      toast.success(res.message);
      formRef.current?.reset();
      setPw("");
    }
    return res;
  }, null);

  return (
    <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="currentPassword">Current password</Label>
        <PasswordInput id="currentPassword" name="currentPassword" autoComplete="current-password" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Re-enter new password</Label>
        <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" required />
      </div>
      {pw && (
        <div className="sm:col-span-2">
          <PasswordStrength value={pw} />
        </div>
      )}
      <div className="sm:col-span-2">
        <FormMessage error={state?.ok === false ? state.error : undefined} />
      </div>
      <div className="flex justify-end sm:col-span-2">
        <SubmitButton variant="outline" pendingText="Updating…">
          <KeyRound /> Change password
        </SubmitButton>
      </div>
    </form>
  );
}
