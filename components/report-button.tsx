"use client";

import { useState, useTransition } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { reportUser } from "@/app/actions/reports";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export function ReportDialog({
  open,
  onOpenChange,
  userId,
  title,
  description,
  target,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  title: string;
  description: string;
  target?: { conversationId?: string; messageId?: string };
}) {
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, 1000))} rows={4} placeholder="Describe the issue…" aria-label="Reason" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending || reason.trim().length < 5}
            onClick={() =>
              start(async () => {
                const res = await reportUser(userId, reason, target);
                if (res.ok) {
                  toast.success(res.message);
                  onOpenChange(false);
                  setReason("");
                } else toast.error(res.error);
              })
            }
          >
            {pending ? <Loader2 className="animate-spin" /> : <Flag />} Submit report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReportButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive cursor-pointer">
        <Flag className="size-3.5" /> Report this profile
      </button>
      <ReportDialog
        open={open}
        onOpenChange={setOpen}
        userId={userId}
        title={`Report ${name}`}
        description="Tell the admins what's wrong — e.g. impersonation, spam or abuse. Reports are confidential."
      />
    </>
  );
}
