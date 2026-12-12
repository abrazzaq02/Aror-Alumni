import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

export function BatchCap({ color, className, iconClassName }: { color: string; className?: string; iconClassName?: string }) {
  return (
    <div
      className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", className)}
      style={{ background: `linear-gradient(135deg, ${color}26, ${color}12)`, color }}
    >
      <GraduationCap className={cn("size-6", iconClassName)} />
    </div>
  );
}
