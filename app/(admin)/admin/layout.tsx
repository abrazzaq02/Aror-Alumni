import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, role } = await requireAdmin();
  const count = { count: "exact", head: true } as const;
  const [pending, eligible, reports] = await Promise.all([
    supabase.from("profiles").select("id", count).eq("status", "pending").eq("onboarding_completed", true),
    supabase
      .from("profiles")
      .select("id", count)
      .eq("academic_status", "graduation_eligible")
      .eq("status", "approved")
      .eq("onboarding_completed", true),
    supabase.from("reports").select("id", count).eq("status", "open"),
  ]);

  return (
    <AdminShell
      email={profile.email}
      hasProfile={profile.onboarding_completed}
      roleLabel={role === "super_admin" ? "Super admin" : "Admin"}
      counts={{ pending: pending.count ?? 0, eligible: eligible.count ?? 0, reports: reports.count ?? 0 }}
    >
      {children}
    </AdminShell>
  );
}
