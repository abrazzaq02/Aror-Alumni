import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, role } = await requireAdmin();
  const { count } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending")
    .eq("onboarding_completed", true);

  return (
    <AdminShell
      email={profile.email}
      hasProfile={profile.onboarding_completed}
      roleLabel={role === "super_admin" ? "Super admin" : "Admin"}
      pending={count ?? 0}
    >
      {children}
    </AdminShell>
  );
}
