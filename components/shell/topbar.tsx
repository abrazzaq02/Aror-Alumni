"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, LogOut, Menu, MessageCircle, Search, Settings, ShieldCheck, UserCircle2, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { UserAvatar } from "@/components/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRealtime } from "./realtime-provider";
import { SidebarNav } from "./sidebar";

export function Topbar({
  name,
  email,
  avatarUrl,
  isAdmin,
  approved,
}: {
  name: string;
  email: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  approved: boolean;
}) {
  const router = useRouter();
  const { counts, userId } = useRealtime();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-md">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <button
            className="grid size-10 place-items-center rounded-xl hover:bg-white lg:hidden cursor-pointer"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="lg:hidden">
            <Logo size={32} withText={false} href="/dashboard" />
          </div>

          <form
            className="relative max-w-md flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(q.trim() ? `/alumni?q=${encodeURIComponent(q.trim())}` : "/alumni");
            }}
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search alumni by name…"
              disabled={!approved}
              className="h-10 w-full rounded-xl border border-border bg-white/80 pl-10 pr-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary/40 focus:ring-[3px] focus:ring-primary/10 disabled:opacity-60"
              aria-label="Search alumni"
            />
          </form>

          <div className="ml-auto flex items-center gap-1.5">
            <IconLink href="/notifications" label="Notifications" count={counts.notifications} color="#F97316">
              <Bell className="size-5" />
            </IconLink>
            <IconLink href={approved ? "/messages" : "/pending"} label="Messages" count={counts.messages} color="#22C55E">
              <MessageCircle className="size-5" />
            </IconLink>

            <DropdownMenu>
              <DropdownMenuTrigger className="ml-1 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 cursor-pointer" aria-label="Account menu">
                <UserAvatar name={name} src={avatarUrl} seed={userId} className="size-9" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <p className="truncate font-semibold">{name}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">{email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <UserCircle2 className="text-brand-purple" /> My profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="text-slate-500" /> Settings
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin">
                      <ShieldCheck className="text-primary" /> Admin panel
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <form action="/auth/signout" method="post">
                  <DropdownMenuItem variant="destructive" asChild>
                    <button type="submit" className="w-full">
                      <LogOut /> Logout
                    </button>
                  </DropdownMenuItem>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-charcoal/40 backdrop-blur-[2px] animate-in fade-in-0" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-beige shadow-lift animate-in slide-in-from-left duration-200">
            <button
              className="absolute right-3 top-4 grid size-9 place-items-center rounded-lg hover:bg-white cursor-pointer"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            <SidebarNav isAdmin={isAdmin} approved={approved} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}

function IconLink({
  href,
  label,
  count,
  color,
  children,
}: {
  href: string;
  label: string;
  count: number;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="relative grid size-10 place-items-center rounded-xl transition-colors hover:bg-white"
      style={{ color }}
    >
      {children}
      {count > 0 && (
        <span className="absolute right-1 top-1 grid min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4.5 text-white ring-2 ring-background">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
