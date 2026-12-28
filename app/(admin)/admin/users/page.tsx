import type { Metadata } from "next";
import Link from "next/link";
import { Search, UserPlus, Users } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { StatusBadge } from "@/components/admin/status-badge";
import { UserActions } from "@/components/admin/user-actions";
import { EmptyState } from "@/components/empty-state";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { requireAdmin } from "@/lib/auth";
import { likePattern } from "@/lib/search";
import type { AccountStatus, Profile } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Manage users" };

const PAGE = 50;
const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "students", label: "Students" },
  { value: "alumni", label: "Alumni" },
  { value: "approved", label: "All verified" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
  { value: "incomplete", label: "Incomplete" },
];

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<"status" | "q" | "batch" | "department" | "page", string | undefined>> }) {
  const params = await searchParams;
  const { status = "", q = "", batch = "", department = "" } = params;
  const { supabase, user, role } = await requireAdmin();

  const [{ data: batches }, { data: departments }] = await Promise.all([
    supabase.from("batches").select("id,name").order("year", { ascending: false }),
    supabase.from("departments").select("id,name").order("name"),
  ]);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  let req = supabase
    .from("profiles")
    .select(
      "id,full_name,email,avatar_url,registration_number,department,academic_status,academic_year,status,onboarding_completed,registration_completed,created_at, batches(name)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status === "incomplete") req = req.eq("onboarding_completed", false);
  else if (["pending", "approved", "suspended", "rejected"].includes(status)) req = req.eq("status", status).eq("onboarding_completed", true);
  else if (status === "students") req = req.eq("status", "approved").eq("onboarding_completed", true).in("academic_status", ["active", "graduation_eligible"]);
  else if (status === "alumni") req = req.eq("status", "approved").eq("onboarding_completed", true).eq("academic_status", "alumni");
  if (isId(batch)) req = req.eq("batch_id", batch);
  if (isId(department)) req = req.eq("department_id", department);
  if (q) {
    const like = likePattern(q).replace(/[,()"]/g, "");
    req = req.or(`full_name.ilike.${like},email.ilike.${like},registration_number.ilike.${like}`);
  }

  const [{ data, count, error }, { data: roles }] = await Promise.all([req, supabase.from("admin_roles").select("user_id,role")]);
  if (error && error.code !== "PGRST103") {
    console.error("Admin user list failed to load", error);
    throw new Error("Could not load the list of users. Please try again.");
  }
  const users = (data ?? []) as unknown as (Profile & { batches: { name: string } | null })[];
  const roleMap = new Map((roles ?? []).map((r) => [r.user_id as string, r.role as "admin" | "super_admin"]));

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pageHref = (p: number) => {
    const sp = new URLSearchParams(Object.entries({ status, q, batch, department }).filter(([, v]) => v));
    if (p > 1) sp.set("page", String(p));
    return `/admin/users${sp.size ? `?${sp}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {total} {total === 1 ? "person" : "people"}
        </p>
        <Button asChild size="sm">
          <Link href="/admin/users/new">
            <UserPlus /> Add student
          </Link>
        </Button>
      </div>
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
      </div>
      <form className="grid gap-2 sm:grid-cols-[1fr_180px_220px_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Name, email or registration number" aria-label="Search" className="pl-10" />
        </div>
        <NativeSelect name="batch" defaultValue={batch} aria-label="Batch">
          <option value="">All batches</option>
          {(batches ?? []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="department" defaultValue={department} aria-label="Program">
          <option value="">All programs</option>
          {(departments ?? []).map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {users.length ? (
        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-beige/60 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Person</th>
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
                            <Link href={`/admin/users/${u.id}`} className="truncate hover:text-primary">
                              {u.full_name || "No name yet"}
                            </Link>
                            {roleMap.get(u.id) && (
                              <Badge variant="default" className="text-[10px]">
                                {roleMap.get(u.id) === "super_admin" ? "Super admin" : "Admin"}
                              </Badge>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{[u.email, u.registration_number].filter(Boolean).join(" · ")}</p>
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
                        <div className="flex flex-wrap gap-1">
                          {u.status === "approved" ? <AcademicBadges status={u.academic_status} year={u.academic_year} /> : <StatusBadge status={u.status as AccountStatus} />}
                        </div>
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
        <EmptyState icon={Users} title="Nobody found" description="Try another filter or search." color="#0D9488" />
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && (
            <Button asChild size="sm" variant="outline">
              <Link href={pageHref(page - 1)}>Previous</Link>
            </Button>
          )}
          <span className="text-muted-foreground">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Button asChild size="sm" variant="outline">
              <Link href={pageHref(page + 1)}>Next</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
