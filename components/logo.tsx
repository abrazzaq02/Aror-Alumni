import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  size = 40,
  withText = true,
  href = "/",
}: {
  className?: string;
  size?: number;
  withText?: boolean;
  href?: string | null;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src="/aror-logo.jpg"
        alt="Aror University logo"
        width={size}
        height={size}
        className="rounded-full bg-white ring-1 ring-border/60"
        priority
      />
      {withText && (
        <span className="leading-tight">
          <span className="block font-display text-lg font-semibold tracking-tight text-primary">Aror Alumni</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">Sukkur · Sindh</span>
        </span>
      )}
    </span>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}
