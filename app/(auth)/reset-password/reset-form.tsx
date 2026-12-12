"use client";

import { useActionState, useState } from "react";
import { KeyRound } from "lucide-react";
import { updatePasswordAction } from "@/app/actions/auth";
import { FormMessage } from "@/components/form-message";
import { PasswordInput, PasswordStrength } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Label } from "@/components/ui/label";

export function ResetForm() {
  const [state, action] = useActionState(updatePasswordAction, null);
  const [password, setPassword] = useState("");
  return (
    <form action={action} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" name="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <PasswordStrength value={password} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Re-enter new password</Label>
        <PasswordInput id="confirmPassword" name="confirmPassword" required />
      </div>
      <FormMessage error={state?.ok === false ? state.error : undefined} />
      <SubmitButton size="lg" className="w-full" pendingText="Updating…">
        <KeyRound /> Update password
      </SubmitButton>
    </form>
  );
}
