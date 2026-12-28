"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FieldError, FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/types";

const ErrorsContext = createContext<Record<string, string>>({});
const PendingContext = createContext(false);

/** Form bound to a server action. Keeps what was typed when the action reports an error. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirmText,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirmText?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmText && !confirm(confirmText)) return;
        const data = new FormData(e.currentTarget);
        start(async () => {
          const res = await action(data);
          setResult(res);
          if (!res.ok) return;
          toast.success(res.message ?? "Saved.");
          if (resetOnSuccess) ref.current?.reset();
          router.refresh();
        });
      }}
    >
      <ErrorsContext.Provider value={result?.fieldErrors ?? {}}>
        <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
      </ErrorsContext.Provider>
      <FormMessage error={result?.ok === false ? result.error : undefined} />
    </form>
  );
}

export function FormButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  const pending = useContext(PendingContext);
  return (
    <Button type="submit" {...props} disabled={pending || props.disabled}>
      {pending && <Loader2 className="animate-spin" />} {children}
    </Button>
  );
}

export function FormField({
  name,
  label,
  hint,
  required,
  className = "",
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const error = useContext(ErrorsContext)[name];
  return (
    <div className={`space-y-2 ${className}`}>
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}

/** Button that runs a server action, optionally asking for a reason or confirmation first. */
export function ActionButton({
  action,
  ask,
  confirmText,
  children,
  ...props
}: {
  action: (input: string) => Promise<ActionResult>;
  ask?: string;
  confirmText?: string;
} & Omit<React.ComponentProps<typeof Button>, "action" | "onClick">) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      {...props}
      disabled={pending || props.disabled}
      onClick={() => {
        let input = "";
        if (ask) {
          const answer = prompt(ask);
          if (answer === null) return;
          input = answer;
        } else if (confirmText && !confirm(confirmText)) return;
        start(async () => {
          const res = await action(input);
          if (res.ok) toast.success(res.message ?? "Done.");
          else toast.error(res.error);
          router.refresh();
        });
      }}
    >
      {pending && <Loader2 className="animate-spin" />} {children}
    </Button>
  );
}
