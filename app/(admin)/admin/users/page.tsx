import type { Metadata } from "next";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { StatusBadge } from "@/components/admin/status-badge";
import { UserActions } from "@/components/admin/user-actions";
import { EmptyState } from "@/components/empty-state";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/lib/auth";
import { likePattern } from "@/lib/search";
import type { AccountStatus, Profile } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Manage users" };

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Accepted" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
  { value: "incomplete", label: "Incomplete" },
];

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status = "", q = "" } = await searchParams;
  const { supabase, user, role } = await requireAdmin();

  let req = supabase
    .from("profiles")
    .select("id,full_name,email,avatar_url,department,graduation_year,status,onboarding_completed,registration_completed,created_at, batches(name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status === "incomplete") req = req.eq("onboarding_completed", false);
  else if (["pending", "approved", "suspended", "rejected"].includes(status)) req = req.eq("status", status).eq("onboarding_completed", true);
  if (q) req = req.or(`full_name.ilike.${likePattern(q).replace(/[,()]/g, "")},email.ilike.${likePattern(q).replace(/[,()]/g, "")}`);

  const [{ data, error }, { data: roles }] = await Promise.all([req, supabase.from("admin_roles").select("user_id,role")]);
  if (error) {
    console.error("Admin user list failed to load", error);
    throw new Error("Could not load the list of users. Please try again.");
  }
  const users = (data ?? []) as unknown as (Profile & { batches: { name: string } | null })[];
  const roleMap = new Map((roles ?? []).map((r) => [r.user_id as string, r.role as "admin" | "super_admin"]));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/admin/users${f.value ? `?status=${f.value}` : ""}`}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                status === f.value ? "bg-primary text-white" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form className="relative w-full sm:w-72">
          {status && <input type="hidden" name="status" value={status} />}
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search name or email" className="h-10 pl-10" />
        </form>
      </div>

      {users.length ? (
        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-beige/60 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Alumni</th>
                  <th className="hidden px-4 py-3 md:table-cell">Batch / Dept</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="hidden px-4 py-3 lg:table-cell">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-background/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <UserAvatar name={u.full_name} src={u.avatar_url} seed={u.id} className="size-9" />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-semibold">
                            <span className="truncate">{u.full_name || "—"}</span>
                            {roleMap.get(u.id) && (
                              <Badge variant="default" className="text-[10px]">
                                {roleMap.get(u.id) === "super_admin" ? "Super admin" : "Admin"}
                              </Badge>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                      {u.batches?.name ?? "—"}
                      <br />
                      {u.department ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {u.onboarding_completed ? (
                        <StatusBadge status={u.status as AccountStatus} />
                      ) : (
                        <Badge variant="secondary">{u.registration_completed ? "No profile yet" : "Unverified"}</Badge>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-muted-foreground lg:table-cell">{timeAgo(u.created_at)}</td>
                    <td className="px-4 py-3">
                      <UserActions
                        userId={u.id}
                        status={u.status as AccountStatus}
                        role={roleMap.get(u.id) ?? null}
                        isSelf={u.id === user.id}
                        canManageRoles={role === "super_admin"}
                        compact
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState icon={Users} title="No users found" description="Try another filter or search." color="#0D9488" />
      )}
    </div>
  );
}
