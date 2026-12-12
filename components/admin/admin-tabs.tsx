"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag, GraduationCap, LayoutDashboard, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, color: "#F59E0B" },
  { href: "/admin/users", label: "Users", icon: Users, color: "#0D9488" },
  { href: "/admin/batches", label: "Batches", icon: GraduationCap, color: "#3B82F6" },
  { href: "/admin/reports", label: "Reports", icon: Flag, color: "#DC2626" },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-xl bg-beige p-1 scrollbar-thin">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              "flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-all",
              active ? "bg-white shadow-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="size-4" style={{ color: t.color }} /> {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
