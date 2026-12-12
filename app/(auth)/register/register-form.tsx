"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Info, Mail, Send, User } from "lucide-react";
import { toast } from "sonner";
import { startRegistration } from "@/app/actions/auth";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isUniversityEmail } from "@/lib/validation";

export function RegisterForm() {
  const router = useRouter();
  const [state, action] = useActionState(startRegistration, null);
  const [email, setEmail] = useState("");
  const [clientError, setClientError] = useState<string>();

  useEffect(() => {
    if (state?.ok && state.data) {
      toast.success(state.message);
      const qs = new URLSearchParams({ email: state.data.email, name: state.data.fullName });
      router.push(`/verify-otp?${qs.toString()}`);
    }
  }, [state, router]);

  const emailTyped = email.includes("@");
  const emailValid = isUniversityEmail(email);

  return (
    <form
      action={action}
      className="space-y-5"
      onSubmit={(e) => {
        if (!emailValid) {
          e.preventDefault();
          setClientError("Only official @aror.edu.pk email addresses can register.");
        } else setClientError(undefined);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="fullName">Full Name</Label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="fullName" name="fullName" autoComplete="name" placeholder="e.g. Ayesha Memon" required minLength={2} maxLength={100} className="pl-10" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">University Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="yourname@aror.edu.pk"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="pl-10"
            aria-invalid={emailTyped && !emailValid}
          />
        </div>
        {emailTyped && !emailValid ? (
          <p className="text-xs font-medium text-destructive">Must end with @aror.edu.pk — Gmail, Yahoo and other domains are not accepted.</p>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Info className="size-3.5" /> We&apos;ll send a 6-digit verification code to this address.
          </p>
        )}
      </div>

      <FormMessage error={clientError ?? (state?.ok === false ? state.error : undefined)} />

      <SubmitButton className="w-full" size="lg" pendingText="Sending code…">
        <Send /> Send verification code
      </SubmitButton>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Login
        </Link>
      </p>
    </form>
  );
}
