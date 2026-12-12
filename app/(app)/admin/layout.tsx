import { ShieldCheck } from "lucide-react";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireAdmin();
  return (
    <div>
      <PageHeader
        icon={ShieldCheck}
        title="Admin Panel"
        description={`Manage alumni verification, batches and reports · ${role === "super_admin" ? "Super admin" : "Admin"}`}
        color="#7A1F2B"
      />
      <AdminTabs />
      <div className="mt-6">{children}</div>
    </div>
  );
}
