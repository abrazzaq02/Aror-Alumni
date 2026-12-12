import Image from "next/image";
import Link from "next/link";

export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-7">
      <Link href="/" className="inline-flex items-center gap-3">
        <Image src="/aror-logo.jpg" alt="Aror University logo" width={52} height={52} className="rounded-full ring-1 ring-border" priority />
        <span className="leading-tight">
          <span className="block font-display text-2xl font-semibold text-primary">Aror Alumni</span>
          <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Aror University · Sukkur</span>
        </span>
      </Link>
      <h1 className="mt-8 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
