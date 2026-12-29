import type { Metadata } from "next";
import Link from "next/link";
import { History, KeyRound, ShieldCheck } from "lucide-react";
import { AuditList } from "@/components/admin/audit-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AuditRow } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Security" };

const PAGE = 50;
const FILTERS: Record<string, { label: string; entities?: string[] }> = {
  all: { label: "Everything" },
  students: { label: "Students", entities: ["profiles", "student_invites"] },
  structure: { label: "Batches and programs", entities: ["batches", "departments", "faculties", "batch_departments"] },
  graduation: { label: "Graduation policies", entities: ["graduation_policies"] },
  security: { label: "Roles, settings, reports", entities: ["admin_roles", "app_settings", "email_exceptions", "reports"] },
};

const PERMISSIONS = [
  ["Own profile", "Yes", "Yes", "Yes"],
  ["Student and alumni profiles", "Yes", "Yes", "Yes"],
  ["Alumni contact details", "No", "Yes", "Yes"],
  ["Students' contact details and registration numbers", "No", "No", "Yes, logged"],
  ["Alumni card", "No", "Own only", "Only if alumni"],
  ["Message requests and chat", "With alumni", "Yes", "If student or alumni"],
  ["Read private chats", "Own only", "Own only", "Reported parts only"],
  ["Change roles, delete accounts", "No", "No", "Super admin"],
];

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ show?: string; page?: string }> }) {
  const { show = "all", page: rawPage } = await searchParams;
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);
  const filter = FILTERS[show] ?? FILTERS.all;
  const { supabase } = await requireAdmin();
  let req = supabase.from("audit_logs").select("*", { count: "exact" }).order("id", { ascending: false });
  if (filter.entities) req = req.in("entity", filter.entities);
  const [{ data, count, error }, { data: admins }] = await Promise.all([
    req.range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("admin_roles").select("user_id,role,profiles!admin_roles_user_id_fkey(full_name,email)"),
  ]);
  if (error && error.code !== "PGRST103") throw new Error("Could not load the history. Please try again.");
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number) => `/admin/audit?show=${show}&page=${p}`;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="min-w-0 rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <ShieldCheck className="size-5 text-primary" /> People with admin access
          </h2>
          <ul className="divide-y divide-border/60">
            {((admins ?? []) as unknown as { user_id: string; role: string; profiles: { full_name: string; email: string } | null }[]).map((a) => (
              <li key={a.user_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <Link href={`/admin/users/${a.user_id}`} className="min-w-0 hover:text-primary">
                  <span className="block truncate font-semibold">{a.profiles?.full_name || "No name yet"}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.profiles?.email}</span>
                </Link>
                <Badge>{a.role === "super_admin" ? "Super admin" : "Admin"}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">A super admin changes roles from the menu on a person&apos;s record.</p>
        </section>
        <section className="min-w-0 rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <KeyRound className="size-5 text-brand-purple" /> Who can see what
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-md text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-3 font-semibold">Access</th>
                  <th className="py-1.5 pr-3 font-semibold">Student</th>
                  <th className="py-1.5 pr-3 font-semibold">Alumni</th>
                  <th className="py-1.5 font-semibold">Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {PERMISSIONS.map(([label, ...cells]) => (
                  <tr key={label}>
                    <th scope="row" className="py-1.5 pr-3 font-medium">
                      {label}
                    </th>
                    {cells.map((c, i) => (
                      <td key={i} className={cn("py-1.5 pr-3", c === "No" && "text-muted-foreground")}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
        <h2 className="mb-3 flex items-center gap-2 font-bold">
          <History className="size-5 text-brand-blue" /> Audit log
        </h2>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {Object.entries(FILTERS).map(([key, f]) => (
            <Link
              key={key}
              href={`/admin/audit?show=${key}`}
              className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", filter === f ? "bg-primary text-white" : "bg-background text-muted-foreground hover:text-foreground")}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <AuditList supabase={supabase} rows={(data ?? []) as AuditRow[]} />
        {pages > 1 && (
          <div className="mt-3 flex items-center justify-center gap-3 text-sm">
            {page > 1 && (
              <Button asChild size="sm" variant="outline">
                <Link href={href(page - 1)}>Newer</Link>
              </Button>
            )}
            <span className="text-muted-foreground">
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Button asChild size="sm" variant="outline">
                <Link href={href(page + 1)}>Older</Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
