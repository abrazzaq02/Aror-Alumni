import {
  Bell,
  GraduationCap,
  Home,
  IdCard,
  LayoutDashboard,
  MessageCircle,
  Search,
  Settings,
  UserCircle2,
  UserPlus,
  Users,
} from "lucide-react";

/** `need`: who sees the item. The pages and the database enforce the same rule. */
export const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home, color: "#7A1F2B" },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, color: "#F59E0B" },
  { href: "/family", label: "Community and Networking", icon: Users, color: "#3B82F6", need: "verified" },
  { href: "/alumni", label: "Alumni", icon: GraduationCap, color: "#0D9488", need: "verified" },
  { href: "/search", label: "Search", icon: Search, color: "#8B5CF6", need: "verified" },
  { href: "/messages", label: "Messages", icon: MessageCircle, color: "#22C55E", need: "chat", count: "messages" },
  { href: "/requests", label: "Message Requests", icon: UserPlus, color: "#EC4899", need: "chat", count: "requests" },
  { href: "/alumni-card", label: "Alumni Card", icon: IdCard, color: "#A07C2C", need: "alumni" },
  { href: "/profile", label: "My Profile", icon: UserCircle2, color: "#8B5CF6" },
  { href: "/notifications", label: "Notifications", icon: Bell, color: "#F97316", count: "notifications" },
  { href: "/settings", label: "Settings", icon: Settings, color: "#64748B" },
] as const;
