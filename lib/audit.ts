import { academicLabel, yearLabel } from "@/lib/academic";
import type { AcademicStatus } from "@/lib/types";

export interface AuditRow {
  id: number;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

const ENTITY: Record<string, string> = {
  profiles: "Student",
  batches: "Batch",
  departments: "Program",
  faculties: "Faculty",
  batch_departments: "Batch program",
  graduation_policies: "Graduation policy",
  app_settings: "Settings",
  admin_roles: "Admin role",
  student_invites: "Added student",
  email_exceptions: "Allowed email",
  reports: "Report",
};
const ACTION: Record<string, string> = {
  insert: "created",
  update: "changed",
  delete: "removed",
  student_updated: "record changed",
  student_viewed: "record opened",
  student_deleted: "account deleted",
  academic_status_changed: "academic status changed",
  academic_year_changed: "moved to a new year",
};
const HIDDEN = new Set(["_name", "id", "created_by", "granted_by", "graduation_confirmed_by", "slug"]);
const words = (key: string) => key.replace(/_id$/, "").replaceAll("_", " ");

export function auditTitle(row: AuditRow) {
  return `${ENTITY[row.entity] ?? row.entity} ${ACTION[row.action] ?? row.action}`;
}

/** Readable list of what changed. `names` maps batch and program ids to their names. */
export function auditDetails(row: AuditRow, names: Map<string, string>): string[] {
  const d = row.details ?? {};
  const show = (key: string, value: unknown) => {
    if (value === null || value === undefined || value === "") return "empty";
    if (typeof value === "boolean") return value ? "yes" : "no";
    const text = typeof value === "object" ? JSON.stringify(value) : String(value);
    return names.get(text) ?? text;
  };
  if (row.action === "academic_status_changed")
    return [`${academicLabel(d.from as AcademicStatus, null)} → ${academicLabel(d.to as AcademicStatus, null)}`];
  if (row.action === "academic_year_changed") return [`${yearLabel(d.from as number)} → ${yearLabel(d.to as number)}`];
  const name = d._name ? [String(d._name)] : [];
  return [
    ...name,
    ...Object.entries(d)
      .filter(([k]) => !HIDDEN.has(k))
      .map(([k, v]) =>
        v && typeof v === "object" && "to" in v
          ? `${words(k)}: ${show(k, (v as { from?: unknown }).from)} → ${show(k, (v as { to: unknown }).to)}`
          : `${words(k)}: ${show(k, v)}`,
      ),
  ];
}
