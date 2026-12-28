import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { auditDetails, auditTitle, type AuditRow } from "@/lib/audit";

/** Renders audit rows, looking up the people, batches and programs they mention. */
export async function AuditList({ supabase, rows, linkPeople = true }: { supabase: SupabaseClient; rows: AuditRow[]; linkPeople?: boolean }) {
  const ids = [
    ...new Set(
      rows.flatMap((r) => [r.actor_id, r.entity === "profiles" || r.entity === "admin_roles" ? (r.entity_id ?? (r.details.user_id as string)) : null]),
    ),
  ].filter((id): id is string => !!id && /^[0-9a-f-]{36}$/i.test(id));
  const [{ data: people }, { data: batches }, { data: departments }, { data: faculties }] = await Promise.all([
    ids.length ? supabase.from("profiles").select("id,full_name,email").in("id", ids) : Promise.resolve({ data: [] }),
    supabase.from("batches").select("id,name"),
    supabase.from("departments").select("id,name"),
    supabase.from("faculties").select("id,name"),
  ]);
  const person = new Map((people ?? []).map((p) => [p.id as string, (p.full_name || p.email) as string]));
  const names = new Map([...(batches ?? []), ...(departments ?? []), ...(faculties ?? [])].map((x) => [x.id as string, x.name as string]));

  if (!rows.length) return <p className="py-3 text-sm text-muted-foreground">Nothing recorded yet.</p>;
  return (
    <ul className="divide-y divide-border/60">
      {rows.map((r) => (
        <li key={r.id} className="py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="font-semibold">
              {auditTitle(r)}
              {linkPeople && r.entity === "profiles" && r.entity_id && person.has(r.entity_id) && (
                <>
                  {": "}
                  <Link href={`/admin/users/${r.entity_id}`} className="text-primary hover:underline">
                    {person.get(r.entity_id)}
                  </Link>
                </>
              )}
            </p>
            <time className="text-xs text-muted-foreground" dateTime={r.created_at}>
              {new Date(r.created_at).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
            </time>
          </div>
          <p className="text-xs text-muted-foreground">By {r.actor_id ? (person.get(r.actor_id) ?? "a deleted account") : "the system (automatic)"}</p>
          {auditDetails(r, names).map((line) => (
            <p key={line} className="mt-0.5 break-words text-xs text-foreground/80">
              {line}
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}
