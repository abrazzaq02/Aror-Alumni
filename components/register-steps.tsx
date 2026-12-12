import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Your details", "Verify email", "Set password"];

export function RegisterSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="mb-7 flex items-center gap-2">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-colors",
                done && "bg-brand-green text-white",
                active && "bg-primary text-white ring-4 ring-primary/15",
                !done && !active && "bg-beige text-muted-foreground",
              )}
            >
              {done ? <Check className="size-4" /> : n}
            </span>
            <span className={cn("hidden text-xs font-semibold sm:block", active ? "text-foreground" : "text-muted-foreground")}>
              {label}
            </span>
            {n < STEPS.length && <span className={cn("h-0.5 flex-1 rounded-full", done ? "bg-brand-green" : "bg-beige")} />}
          </li>
        );
      })}
    </ol>
  );
}
