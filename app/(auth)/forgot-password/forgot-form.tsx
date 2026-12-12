"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Mail, Send } from "lucide-react";
import { requestPasswordReset } from "@/app/actions/auth";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotForm({ linkExpired }: { linkExpired?: boolean }) {
  const [state, action] = useActionState(requestPasswordReset, null);
  return (
    <form action={action} className="space-y-5">
      {linkExpired && !state && <FormMessage error="That reset link is invalid or has expired. Request a new one below." />}
      <div className="space-y-2">
        <Label htmlFor="email">University Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="email" name="email" type="email" placeholder="yourname@aror.edu.pk" required className="pl-10" />
        </div>
      </div>
      <FormMessage error={state?.ok === false ? state.error : undefined} success={state?.ok ? state.message : undefined} />
      <SubmitButton size="lg" className="w-full" pendingText="Sending…">
        <Send /> Send reset link
      </SubmitButton>
      <Link href="/login" className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to login
      </Link>
    </form>
  );
}
