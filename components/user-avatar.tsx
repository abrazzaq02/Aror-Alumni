import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";

const PALETTE = [
  "bg-amber-100 text-amber-700",
  "bg-teal-100 text-teal-700",
  "bg-violet-100 text-violet-700",
  "bg-blue-100 text-blue-700",
  "bg-green-100 text-green-700",
  "bg-rose-100 text-rose-700",
];

function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export function UserAvatar({
  name,
  src,
  className,
  online,
  seed,
}: {
  name?: string | null;
  src?: string | null;
  className?: string;
  online?: boolean;
  seed?: string;
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar className={cn("ring-2 ring-white", className)}>
        {src ? <AvatarImage src={src} alt={name ?? "Alumni"} /> : null}
        <AvatarFallback className={cn("text-sm", colorFor(seed ?? name ?? "a"))}>{initials(name)}</AvatarFallback>
      </Avatar>
      {online !== undefined && (
        <span
          className={cn(
            "absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-white",
            online ? "bg-brand-green" : "bg-stone-300",
          )}
          aria-label={online ? "Online" : "Offline"}
        />
      )}
    </span>
  );
}
