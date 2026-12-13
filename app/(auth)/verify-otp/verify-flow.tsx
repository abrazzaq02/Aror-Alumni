"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { ArrowLeft, Loader2, MailCheck, RotateCw, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { completeRegistration, resendOtp, verifyRegistrationOtp } from "@/app/actions/auth";
import { FormMessage } from "@/components/form-message";
import { OtpInput } from "@/components/otp-input";
import { PasswordInput, PasswordStrength } from "@/components/password-input";
import { RegisterSteps } from "@/components/register-steps";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { OTP_LENGTH } from "@/lib/validation";

const RESEND_SECONDS = 60;

export function VerifyFlow({
  email,
  fullName,
  initialStep,
}: {
  email: string;
  fullName: string;
  initialStep: "otp" | "password";
}) {
  const [step, setStep] = useState(initialStep);
  return (
    <>
      <RegisterSteps current={step === "otp" ? 2 : 3} />
      {step === "otp" ? (
        <OtpStep email={email} fullName={fullName} onVerified={() => setStep("password")} />
      ) : (
        <PasswordStep fullName={fullName} email={email} />
      )}
    </>
  );
}

function OtpStep({ email, fullName, onVerified }: { email: string; fullName: string; onVerified: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [verifying, startVerify] = useTransition();
  const [resending, startResend] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function verify(value = code) {
    if (value.length !== OTP_LENGTH) return setError(`Enter the ${OTP_LENGTH}-digit code from your email.`);
    setError(undefined);
    startVerify(async () => {
      const res = await verifyRegistrationOtp(email, value);
      if (!res.ok) {
        setError(res.error);
        setCode("");
        return;
      }
      toast.success("Email verified successfully!");
      onVerified();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 rounded-2xl bg-brand-teal/8 p-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-teal/15 text-brand-teal">
          <MailCheck className="size-5" />
        </div>
        <p className="text-sm">
          Code sent to <strong className="break-all">{email}</strong>. It expires in 10 minutes. If the email
          contains a link instead, simply click it in this browser.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify();
        }}
        className="space-y-5"
      >
        <div className="space-y-2">
          <Label>Verification code</Label>
          <OtpInput
            value={code}
            length={OTP_LENGTH}
            disabled={verifying}
            invalid={!!error}
            onChange={(v) => {
              setCode(v);
              if (v.length === OTP_LENGTH) verify(v);
            }}
          />
        </div>
        <FormMessage error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={verifying || code.length !== OTP_LENGTH}>
          {verifying ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Verify email
        </Button>
      </form>

      <div className="flex items-center justify-between text-sm">
        <Link href="/register" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Change email
        </Link>
        <button
          type="button"
          disabled={cooldown > 0 || resending}
          onClick={() =>
            startResend(async () => {
              const res = await resendOtp(email, fullName);
              if (res.ok) {
                toast.success(res.message ?? "Code sent");
                setCooldown(RESEND_SECONDS);
              } else toast.error(res.error);
            })
          }
          className="inline-flex items-center gap-1.5 font-semibold text-primary disabled:text-muted-foreground cursor-pointer disabled:cursor-not-allowed"
        >
          <RotateCw className={`size-4 ${resending ? "animate-spin" : ""}`} />
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </div>
  );
}

function PasswordStep({ fullName, email }: { fullName: string; email: string }) {
  const [state, action] = useActionState(completeRegistration, null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="fullName" value={fullName} />
      <div className="rounded-2xl bg-brand-green/10 px-4 py-3 text-sm text-green-800">
        <strong>{email}</strong> is verified ✓
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Create a strong password"
        />
        <PasswordStrength value={password} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Re-enter Password</Label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={mismatch}
          placeholder="Type it again"
        />
        {mismatch && <p className="text-xs font-medium text-destructive">Passwords do not match</p>}
      </div>
      <FormMessage error={state?.ok === false ? state.error : undefined} />
      <SubmitButton size="lg" className="w-full" pendingText="Creating account…" disabled={mismatch}>
        <UserPlus /> Create Account
      </SubmitButton>
    </form>
  );
}
