"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Ban, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { setUserStatus, updateReport } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

export function ReportActions({
  reportId,
  reportedUserId,
  reportedStatus,
}: {
  reportId: string;
  reportedUserId: string;
  reportedStatus: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap gap-2">
      {reportedStatus !== "suspended" && (
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => {
            const reason = prompt("Suspension reason (shown to the user):");
            if (reason === null) return;
            run(async () => {
              const r = await setUserStatus(reportedUserId, "suspended", reason);
              if (!r.ok) return r;
              return updateReport(reportId, "resolved", `User suspended: ${reason}`);
            });
          }}
        >
          {pending ? <Loader2 className="animate-spin" /> : <Ban />} Suspend user
        </Button>
      )}
      <Button size="sm" variant="success" disabled={pending} onClick={() => run(() => updateReport(reportId, "resolved"))}>
        <Check /> Resolve
      </Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => updateReport(reportId, "dismissed"))}>
        <X /> Dismiss
      </Button>
    </div>
  );
}
