import { Badge } from "@/components/ui/badge";
import type { AccountStatus } from "@/lib/types";

const MAP = {
  approved: { variant: "success", label: "Approved" },
  pending: { variant: "warning", label: "Pending" },
  rejected: { variant: "secondary", label: "Rejected" },
  suspended: { variant: "danger", label: "Suspended" },
} as const;

export function StatusBadge({ status }: { status: AccountStatus }) {
  const m = MAP[status];
  return <Badge variant={m.variant}>{m.label}</Badge>;
}
