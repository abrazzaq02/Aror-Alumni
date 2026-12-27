"use client";

import Link from "next/link";
import { useActionState } from "react";
import { LogIn, Mail } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { FormMessage } from "@/components/form-message";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, null);

  return (
    <form
      action={action}
      className="space-y-5"
    >
      <input type="hidden" name="next" value={next ?? "/dashboard"} />
      <div className="space-y-2">
        <Label htmlFor="email">University Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="f23ari02@aror.edu.pk"
            required
            className="pl-10"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="••••••••" required />
      </div>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <Checkbox name="remember" defaultChecked />
          Remember me
        </label>
        <Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
          Forgot password?
        </Link>
      </div>

      <FormMessage error={state?.ok === false ? state.error : undefined} />

      <SubmitButton className="w-full" size="lg" pendingText="Signing in…">
        <LogIn /> Login
      </SubmitButton>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> New to Aror Alumni? <span className="h-px flex-1 bg-border" />
      </div>
      <Link
        href="/register"
        className="flex h-11 w-full items-center justify-center rounded-xl border border-border bg-white text-sm font-semibold transition-colors hover:border-primary/30 hover:bg-accent"
      >
        Create your alumni account
      </Link>
    </form>
  );
}
