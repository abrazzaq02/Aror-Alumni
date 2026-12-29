"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useRealtime } from "./realtime-provider";

export function SidebarNav({
  isAdmin,
  verified,
  chat,
  alumni,
  onNavigate,
}: {
  isAdmin: boolean;
  verified: boolean;
  chat: boolean;
  alumni: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { counts } = useRealtime();
  const items = NAV_ITEMS.filter((item) => !("need" in item) || { verified, chat, alumni }[item.need]);

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-6">
        <Logo size={40} href="/dashboard" />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 scrollbar-thin" aria-label="Main">
        {items.map((item) => {
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
          const count = "count" in item ? counts[item.count] : 0;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                active ? "bg-white text-foreground shadow-soft" : "text-foreground/70 hover:bg-white/60 hover:text-foreground",
              )}
            >
              <span
                className={cn("grid size-8 place-items-center rounded-lg transition-transform group-hover:scale-110")}
                style={{ backgroundColor: `${item.color}${active ? "26" : "18"}`, color: item.color }}
              >
                <Icon className="size-4.5" />
              </span>
              <span className="flex-1">{item.label}</span>
              {count > 0 && (
                <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="p-3">
        {isAdmin && (
          <Link
            href="/admin"
            onClick={onNavigate}
            className="mb-1 flex items-center gap-3 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <ShieldCheck className="size-4.5" /> Open Admin Panel
          </Link>
        )}
        <form action="/auth/signout" method="post">
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-destructive/8 hover:text-destructive cursor-pointer">
            <span className="grid size-8 place-items-center rounded-lg bg-destructive/10 text-destructive">
              <LogOut className="size-4.5" />
            </span>
            Logout
          </button>
        </form>
      </div>
    </div>
  );
}
