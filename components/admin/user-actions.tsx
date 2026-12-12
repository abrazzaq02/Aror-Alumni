"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Ban, Check, Loader2, MoreHorizontal, RotateCcw, ShieldCheck, ShieldOff, X } from "lucide-react";
import { toast } from "sonner";
import { setUserRole, setUserStatus } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AccountStatus } from "@/lib/types";

export function UserActions({
  userId,
  status,
  role,
  isSelf,
  canManageRoles,
  compact,
}: {
  userId: string;
  status: AccountStatus;
  role: "admin" | "super_admin" | null;
  isSelf: boolean;
  canManageRoles: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const changeStatus = (s: AccountStatus, askReason = false) => {
    let reason: string | undefined;
    if (askReason) {
      const r = prompt(s === "suspended" ? "Reason for suspension (shown to the user):" : "Reason (optional, shown to the user):");
      if (r === null) return;
      reason = r;
    }
    start(async () => {
      const res = await setUserStatus(userId, s, reason);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });
  };

  const changeRole = (r: "admin" | "super_admin" | null) =>
    start(async () => {
      const res = await setUserRole(userId, r);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });

  if (isSelf) return <span className="text-xs text-muted-foreground">You</span>;

  return (
    <div className="flex items-center justify-end gap-1.5">
      {status === "pending" && (
        <>
          <Button size="sm" variant="success" disabled={pending} onClick={() => changeStatus("approved")}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />} Approve
          </Button>
          {!compact && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => changeStatus("rejected", true)}>
              <X /> Reject
            </Button>
          )}
        </>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label="More actions" disabled={pending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {status !== "approved" && (
            <DropdownMenuItem onClick={() => changeStatus("approved")}>
              {status === "suspended" ? <RotateCcw className="text-brand-teal" /> : <Check className="text-brand-green" />}
              {status === "suspended" ? "Reactivate account" : "Approve"}
            </DropdownMenuItem>
          )}
          {status !== "rejected" && status !== "suspended" && (
            <DropdownMenuItem onClick={() => changeStatus("rejected", true)}>
              <X className="text-muted-foreground" /> Reject verification
            </DropdownMenuItem>
          )}
          {status !== "suspended" && (
            <DropdownMenuItem variant="destructive" onClick={() => changeStatus("suspended", true)}>
              <Ban /> Suspend / deactivate
            </DropdownMenuItem>
          )}
          {canManageRoles && (
            <>
              <DropdownMenuSeparator />
              {role ? (
                <DropdownMenuItem onClick={() => changeRole(null)}>
                  <ShieldOff /> Remove admin role
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => changeRole("admin")}>
                  <ShieldCheck className="text-primary" /> Make admin
                </DropdownMenuItem>
              )}
              {role !== "super_admin" && (
                <DropdownMenuItem onClick={() => changeRole("super_admin")}>
                  <ShieldCheck className="text-gold" /> Make super admin
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
