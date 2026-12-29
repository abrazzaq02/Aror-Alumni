import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CalendarHeart,
  GraduationCap,
  HeartHandshake,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { getAuthContext } from "@/lib/auth";
import type { Batch } from "@/lib/types";

const REASONS = [
  { icon: ShieldCheck, color: "#0D9488", title: "Verified members only", text: "Every member signs up with an official @aror.edu.pk email, verified by a one-time code." },
  { icon: Users, color: "#8B5CF6", title: "Find your batchmates", text: "See enrolled students in Community and Networking, and search alumni by department, year, profession or city." },
  { icon: MessageCircle, color: "#3B82F6", title: "Private chat with alumni", text: "Send an alumni member a message request. The chat opens once they accept. No spam." },
  { icon: Lock, color: "#F59E0B", title: "Approved members only", text: "Profiles are visible only to members approved by an admin. Contact details only to alumni." },
];

const BENEFITS = [
  { icon: Briefcase, color: "#F59E0B", title: "Career opportunities", text: "Discover where alumni work and open doors through warm introductions." },
  { icon: HeartHandshake, color: "#EC4899", title: "Mentorship", text: "Learn from seniors in architecture, design, arts and heritage practice." },
  { icon: CalendarHeart, color: "#22C55E", title: "Stay in the loop", text: "Get notified when classmates connect or reach out to you." },
  { icon: MapPin, color: "#3B82F6", title: "Alumni near you", text: "See which alumni live in your city — from Sukkur to the world." },
];

export default async function LandingPage() {
  const { supabase, user } = await getAuthContext();
  const { data: overview } = await supabase.rpc("public_overview");
  const batches = ((overview?.batches ?? []) as Pick<Batch, "name" | "color">[]).slice(0, 8);

  return (
    <div className="min-h-dvh overflow-x-hidden">
      {/* NAV */}
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo size={38} />
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#about" className="hover:text-foreground transition-colors">About</a>
            <a href="#why" className="hover:text-foreground transition-colors">Why join</a>
            <a href="#batches" className="hover:text-foreground transition-colors">Batches</a>
            <a href="#benefits" className="hover:text-foreground transition-colors">Benefits</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild>
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex">
                  <Link href="/login">Login</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Join now</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative">
        <div className="absolute inset-0 bg-dots [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.1fr_1fr]">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/70 px-3 py-1 text-xs font-semibold text-gold">
              <Sparkles className="size-3.5" /> Official Aror University alumni community
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
              One University.{" "}
              <span className="relative whitespace-nowrap text-primary">
                Countless
                <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" fill="none" aria-hidden>
                  <path d="M2 9c40-6 120-8 196-3" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>{" "}
              Connections.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Reconnect with your classmates, discover fellow alumni, and build meaningful professional relationships
              through the Aror Alumni Community.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={user ? "/dashboard" : "/register"}>
                  Join Alumni Network <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Login</Link>
              </Button>
            </div>
            <div className="mt-8 flex items-center gap-3 text-sm text-muted-foreground">
              <ShieldCheck className="size-5 text-brand-teal" />
              Only verified <strong className="font-semibold text-foreground">@aror.edu.pk</strong> emails can join.
            </div>
          </div>

          {/* Illustration */}
          <div className="relative mx-auto aspect-square w-full max-w-md">
            <div className="absolute inset-6 rounded-[3rem] bg-gradient-to-br from-[#FDE7C8] via-[#F9EEDB] to-[#EADCF8] shadow-lift" />
            <div className="absolute inset-0 grid place-items-center">
              <div className="relative grid size-44 place-items-center rounded-full bg-white shadow-lift ring-8 ring-white/60 animate-float">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/aror-logo.jpg" alt="Aror University" className="size-36 rounded-full object-cover" />
              </div>
            </div>
            <FloatingChip className="left-0 top-10" color="#F59E0B" icon={GraduationCap} label={batches[0]?.name ?? "Your batch"} delay="0s" />
            <FloatingChip className="right-0 top-20" color="#0D9488" icon={MessageCircle} label="New message" delay="1s" />
            <FloatingChip className="bottom-16 left-2" color="#8B5CF6" icon={Users} label="Batchmates" delay="2s" />
            <FloatingChip className="bottom-6 right-6" color="#3B82F6" icon={UserCheck} label="Verified alumni" delay="1.5s" />
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 rounded-[2rem] border border-border/70 bg-card p-8 shadow-soft md:grid-cols-2 md:p-12">
          <div>
            <SectionKicker>About Aror Alumni</SectionKicker>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              A home for every graduate of Aror University
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Aror University of Art, Architecture, Design &amp; Heritage in Sukkur, Sindh has shaped architects,
              designers, artists and heritage professionals. Aror Alumni keeps that community together — a trusted
              space to reconnect, collaborate and grow, long after graduation day.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: GraduationCap, color: "#F59E0B", label: "Batch communities" },
              { icon: Search, color: "#0D9488", label: "Alumni directory" },
              { icon: MessageCircle, color: "#3B82F6", label: "Real-time chat" },
              { icon: ShieldCheck, color: "#8B5CF6", label: "Admin verified" },
            ].map((f) => (
              <div key={f.label} className="rounded-2xl bg-background p-5 transition-transform hover:-translate-y-1">
                <div className="grid size-11 place-items-center rounded-xl" style={{ backgroundColor: `${f.color}1f`, color: f.color }}>
                  <f.icon className="size-5.5" />
                </div>
                <p className="mt-3 text-sm font-semibold">{f.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY */}
      <section id="why" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="text-center">
          <SectionKicker>Why join our community?</SectionKicker>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Built on trust, designed for people</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((r) => (
            <FeatureCard key={r.title} {...r} />
          ))}
        </div>
      </section>

      {/* BATCHES */}
      <section id="batches" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <SectionKicker>Explore batches</SectionKicker>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Find your batch</h2>
          </div>
          <Button asChild variant="outline">
            <Link href="/family">
              View all batches <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {batches.map((b) => (
            <Link
              key={b.name}
              href="/family"
              className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-6 shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift"
            >
              <div className="absolute -right-8 -top-8 size-28 rounded-full transition-transform duration-500 group-hover:scale-150" style={{ backgroundColor: `${b.color}1a` }} />
              <div className="relative grid size-14 place-items-center rounded-2xl" style={{ backgroundColor: `${b.color}22`, color: b.color }}>
                <GraduationCap className="size-7" />
              </div>
              <p className="relative mt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Batch</p>
              <h3 className="relative text-xl font-bold">{b.name}</h3>
              <span className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold" style={{ color: b.color }}>
                Explore <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* CONNECT */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-primary px-8 py-14 text-primary-foreground shadow-lift md:px-14">
          <div className="absolute -right-20 -top-20 size-72 rounded-full bg-white/5" />
          <div className="absolute -bottom-24 right-40 size-56 rounded-full bg-[#F59E0B]/15" />
          <div className="relative grid items-center gap-10 md:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">Connect with alumni</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Three simple steps to reconnect</h2>
              <p className="mt-4 text-white/75">Conversations only start when both people agree — so every message is welcome.</p>
            </div>
            <ol className="space-y-4">
              {[
                { n: 1, t: "Verify your university email", d: "Register with your @aror.edu.pk address and a one-time code." },
                { n: 2, t: "Complete your profile", d: "Add your batch, program and registration number. An admin verifies it." },
                { n: 3, t: "Meet your community", d: "Find your batch in Community and Networking. Send alumni a message request." },
              ].map((s) => (
                <li key={s.n} className="flex gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-400 font-bold text-charcoal">{s.n}</span>
                  <div>
                    <p className="font-semibold">{s.t}</p>
                    <p className="text-sm text-white/70">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section id="benefits" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="text-center">
          <SectionKicker>Community benefits</SectionKicker>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">More than a directory</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <FeatureCard key={b.title} {...b} />
          ))}
        </div>
        <div className="mt-14 flex flex-col items-center gap-4 text-center">
          <h3 className="font-display text-2xl font-semibold">Ready to reconnect?</h3>
          <Button asChild size="lg">
            <Link href={user ? "/dashboard" : "/register"}>
              Join Alumni Network <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border/70 bg-beige/60">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo size={42} />
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">
              The alumni network of Aror University of Art, Architecture, Design &amp; Heritage, Sukkur, Sindh.
            </p>
          </div>
          <div>
            <p className="text-sm font-bold">Community</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link href="/alumni" className="hover:text-foreground">Alumni directory</Link></li>
              <li><Link href="/family" className="hover:text-foreground">Community and Networking</Link></li>
              <li><Link href="/messages" className="hover:text-foreground">Messages</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold">Account</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link href="/register" className="hover:text-foreground">Create account</Link></li>
              <li><Link href="/login" className="hover:text-foreground">Login</Link></li>
              <li><Link href="/forgot-password" className="hover:text-foreground">Forgot password</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border/60 py-5 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Aror Alumni · Aror University, Sukkur. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

function SectionKicker({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">{children}</p>;
}

function FeatureCard({ icon: Icon, color, title, text }: { icon: typeof Users; color: string; title: string; text: string }) {
  return (
    <div className="group rounded-2xl border border-border/70 bg-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="grid size-12 place-items-center rounded-2xl transition-transform group-hover:rotate-6" style={{ backgroundColor: `${color}1f`, color }}>
        <Icon className="size-6" />
      </div>
      <h3 className="mt-4 font-bold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}

function FloatingChip({
  className,
  color,
  icon: Icon,
  label,
  delay,
}: {
  className: string;
  color: string;
  icon: typeof Users;
  label: string;
  delay: string;
}) {
  return (
    <div
      className={`absolute flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold shadow-lift animate-float ${className}`}
      style={{ animationDelay: delay }}
    >
      <span className="grid size-8 place-items-center rounded-xl" style={{ backgroundColor: `${color}1f`, color }}>
        <Icon className="size-4" />
      </span>
      {label}
    </div>
  );
}
