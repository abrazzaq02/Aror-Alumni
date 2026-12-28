"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeftRight, Building2, CalendarClock, ContactRound, Flag, GraduationCap, Hourglass, LayoutDashboard, LogOut, Menu, ShieldCheck, UserCheck, Users, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users?status=pending", label: "Registration requests", icon: Hourglass, count: "pending" },
  { href: "/admin/users?status=students", label: "Students", icon: Users },
  { href: "/admin/users?status=alumni", label: "Alumni", icon: UserCheck },
  { href: "/admin/users", label: "All registered", icon: ContactRound },
  { href: "/admin/graduation", label: "Graduation", icon: CalendarClock, count: "eligible" },
  { href: "/admin/batches", label: "Batches", icon: GraduationCap },
  { href: "/admin/departments", label: "Faculties and programs", icon: Building2 },
  { href: "/admin/reports", label: "Reports", icon: Flag, count: "reports" },
  { href: "/admin/audit", label: "Security and history", icon: ShieldCheck },
] as const;
const USER_VIEWS = ["pending", "students", "alumni"];

export interface AdminCounts {
  pending: number;
  eligible: number;
  reports: number;
}

/** The admin panel has its own frame, so it is never confused with the member panel. */
export function AdminShell({
  email,
  roleLabel,
  counts,
  hasProfile,
  children,
}: {
  email: string;
  hasProfile: boolean;
  roleLabel: string;
  counts: AdminCounts;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-68 shrink-0 bg-[#3d0f18] lg:block">
        <AdminNav counts={counts} hasProfile={hasProfile} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <button
            className="grid size-10 cursor-pointer place-items-center rounded-xl hover:bg-white lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open admin menu"
          >
            <Menu className="size-5" />
          </button>
          <h1 className="font-display text-xl font-semibold text-primary">Admin Panel</h1>
          <div className="ml-auto min-w-0 text-right leading-tight">
            <p className="text-sm font-semibold">{roleLabel}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="absolute inset-0 bg-charcoal/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-[#3d0f18] shadow-lift">
            <button
              className="absolute right-3 top-4 z-10 grid size-9 cursor-pointer place-items-center rounded-lg text-white hover:bg-white/10"
              onClick={() => setOpen(false)}
              aria-label="Close admin menu"
            >
              <X className="size-5" />
            </button>
            <AdminNav counts={counts} hasProfile={hasProfile} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </div>
  );
}

function AdminNav({ counts, hasProfile, onNavigate }: { counts: AdminCounts; hasProfile: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const status = useSearchParams().get("status");
  // Other status filters (e.g. suspended) belong to "All registered".
  const section = "/" + pathname.split("/").slice(1, 3).join("/");
  const current = pathname === "/admin/users" && status && USER_VIEWS.includes(status) ? `${pathname}?status=${status}` : section;
  const link = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors";

  return (
    <div className="flex h-full flex-col p-3 text-white">
      <div className="flex items-center gap-3 px-2 pb-6 pt-3">
        <Logo size={40} withText={false} href={null} />
        <span className="leading-tight">
          <span className="block font-display text-lg font-semibold">Aror Alumni</span>
          <span className="block text-xs font-semibold text-amber-300">Admin Panel</span>
        </span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Admin">
        {ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={current === item.href ? "page" : undefined}
            className={cn(link, current === item.href ? "bg-white text-primary" : "text-white/80 hover:bg-white/10 hover:text-white")}
          >
            <item.icon className="size-4.5" />
            <span className="flex-1">{item.label}</span>
            {"count" in item && counts[item.count] > 0 && (
              <span className="rounded-full bg-amber-400 px-2 text-xs font-bold text-charcoal">{counts[item.count]}</span>
            )}
          </Link>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/15 pt-3">
        {hasProfile && (
          <Link href="/dashboard" onClick={onNavigate} className={cn(link, "text-white/80 hover:bg-white/10 hover:text-white")}>
            <ArrowLeftRight className="size-4.5" /> Open member panel
          </Link>
        )}
        <form action="/auth/signout" method="post">
          <button className={cn(link, "cursor-pointer text-white/80 hover:bg-white/10 hover:text-white")}>
            <LogOut className="size-4.5" /> Logout
          </button>
        </form>
      </div>
    </div>
  );
}
