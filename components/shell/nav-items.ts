import {
  Bell,
  GraduationCap,
  LayoutDashboard,
  MessageCircle,
  Settings,
  ShieldCheck,
  UserCircle2,
  UserPlus,
  Users,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, color: "#F59E0B" },
  { href: "/profile", label: "My Profile", icon: UserCircle2, color: "#8B5CF6" },
  { href: "/alumni", label: "Alumni Directory", icon: Users, color: "#0D9488", approved: true },
  { href: "/batches", label: "Batch Community", icon: GraduationCap, color: "#3B82F6", approved: true },
  { href: "/messages", label: "Messages", icon: MessageCircle, color: "#22C55E", approved: true, count: "messages" },
  { href: "/requests", label: "Chat Requests", icon: UserPlus, color: "#EC4899", approved: true, count: "requests" },
  { href: "/notifications", label: "Notifications", icon: Bell, color: "#F97316", count: "notifications" },
  { href: "/settings", label: "Settings", icon: Settings, color: "#64748B" },
] as const;

export const ADMIN_ITEM = { href: "/admin", label: "Admin Panel", icon: ShieldCheck, color: "#7A1F2B" } as const;
