import Image from "next/image";
import Link from "next/link";
import { GraduationCap, MessageCircle, ShieldCheck, Users } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-3 sm:p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[1.75rem] border border-border/60 bg-card shadow-lift lg:grid-cols-2">
        {/* Illustration panel */}
        <aside className="relative hidden overflow-hidden bg-[#FDE3C2] lg:block">
          <div className="absolute inset-0 bg-dots opacity-60" />
          <div className="absolute -left-16 -bottom-16 size-64 rounded-full bg-[#F9CF95]/60" />
          <div className="absolute -right-10 top-10 size-40 rounded-full bg-white/40" />
          <div className="relative flex h-full flex-col items-center justify-center p-10 text-center">
            <div className="relative">
              <div className="absolute -top-14 -right-16 rounded-2xl bg-white px-4 py-2 text-xs font-bold tracking-wider text-charcoal shadow-soft">
                ALUMNI
                <span className="absolute -bottom-2 left-4 size-3 rotate-45 bg-white" />
              </div>
              <div className="grid size-52 place-items-center rounded-full bg-white shadow-lift ring-[10px] ring-white/50 animate-float">
                <Image src="/aror-logo.jpg" alt="Aror University" width={184} height={184} className="rounded-full" priority />
              </div>
            </div>
            <h2 className="mt-10 font-display text-3xl font-semibold leading-tight text-charcoal">
              Welcome back to
              <br /> your alumni family
            </h2>
            <p className="mt-3 max-w-xs text-sm text-charcoal/70">
              Reconnect with batchmates from Aror University of Art, Architecture, Design &amp; Heritage.
            </p>
            <div className="mt-8 grid w-full max-w-xs grid-cols-2 gap-3 text-left text-xs font-semibold text-charcoal">
              {[
                { icon: ShieldCheck, color: "#0D9488", t: "Verified only" },
                { icon: Users, color: "#8B5CF6", t: "Batch communities" },
                { icon: MessageCircle, color: "#3B82F6", t: "Private chat" },
                { icon: GraduationCap, color: "#F59E0B", t: "Alumni directory" },
              ].map((f) => (
                <div key={f.t} className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 backdrop-blur">
                  <f.icon className="size-4" style={{ color: f.color }} />
                  {f.t}
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Form panel */}
        <main className="flex flex-col bg-[#FBF9F4] px-6 py-8 sm:px-12 sm:py-10">
          <div className="flex-1">{children}</div>
          <p className="mt-10 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} Aror Alumni, Aror University Sukkur. All rights reserved. ·{" "}
            <Link href="/" className="hover:text-foreground">Home</Link>
          </p>
        </main>
      </div>
    </div>
  );
}
