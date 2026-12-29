"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Clock, Loader2, MessageCircle, Send, UserMinus, X } from "lucide-react";
import { toast } from "sonner";
import { cancelConnection, respondConnectionRequest, sendConnectionRequest } from "@/app/actions/connections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { ConnectionInfo } from "@/lib/types";

export function ConnectionButton({
  otherId,
  otherName,
  currentUserId,
  connection,
  size = "default",
  className,
}: {
  otherId: string;
  otherName: string;
  currentUserId: string;
  connection: ConnectionInfo | null;
  size?: "default" | "sm";
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [now] = useState(() => Date.now());

  if (otherId === currentUserId) return null;

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string; data?: unknown }>, after?: (d: unknown) => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Done");
        after?.(res.data);
        router.refresh();
      } else toast.error(res.error);
    });

  const status = connection?.status;
  const iAmSender = connection?.sender_id === currentUserId;

  if (status === "accepted") {
    return (
      <div className={`flex gap-2 ${className ?? ""}`}>
        <Button asChild size={size} variant="teal" className="flex-1">
          <Link href={connection?.conversation_id ? `/messages/${connection.conversation_id}` : "/messages"}>
            <MessageCircle /> Message
          </Link>
        </Button>
        <Button
          size={size === "sm" ? "icon-sm" : "icon"}
          variant="outline"
          title="Remove connection"
          disabled={pending}
          onClick={() => {
            if (confirm(`Remove your connection with ${otherName}? Messaging will be disabled.`)) {
              run(() => cancelConnection(connection!.id, otherId));
            }
          }}
        >
          {pending ? <Loader2 className="animate-spin" /> : <UserMinus />}
        </Button>
      </div>
    );
  }

  if (status === "pending" && iAmSender) {
    return (
      <Button
        size={size}
        variant="outline"
        className={className}
        disabled={pending}
        onClick={() => run(() => cancelConnection(connection!.id, otherId))}
        title="Click to cancel request"
      >
        {pending ? <Loader2 className="animate-spin" /> : <Clock />} Request sent · Cancel
      </Button>
    );
  }

  if (status === "pending" && !iAmSender) {
    return (
      <div className={`flex gap-2 ${className ?? ""}`}>
        <Button
          size={size}
          variant="success"
          className="flex-1"
          disabled={pending}
          onClick={() =>
            run(
              () => respondConnectionRequest(connection!.id, true),
              (d) => {
                const id = (d as { conversationId?: string } | undefined)?.conversationId;
                if (id) router.push(`/messages/${id}`);
              },
            )
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <Check />} Accept
        </Button>
        <Button size={size} variant="outline" disabled={pending} onClick={() => run(() => respondConnectionRequest(connection!.id, false))}>
          <X /> Decline
        </Button>
      </div>
    );
  }

  const declinedRecently =
    status === "rejected" &&
    iAmSender &&
    connection?.responded_at &&
    now - new Date(connection.responded_at).getTime() < 30 * 24 * 3600 * 1000;

  if (declinedRecently) {
    return (
      <Button size={size} variant="outline" disabled className={className}>
        Request declined
      </Button>
    );
  }

  return (
    <>
      <Button size={size} className={className} onClick={() => setOpen(true)} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <MessageCircle />} Send Message Request
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Message {otherName}</DialogTitle>
            <DialogDescription>
              Your message is sent as a request. If they accept, it opens as a chat and you can both keep writing. You can send one request per day.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            placeholder="Introduce yourself and say why you are writing."
            rows={3}
            aria-label="Your message"
          />
          <p className="-mt-2 text-right text-xs text-muted-foreground">{note.length}/300</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={pending || !note.trim()}
              onClick={() =>
                run(
                  () => sendConnectionRequest(otherId, note),
                  () => {
                    setOpen(false);
                    setNote("");
                  },
                )
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Send />} Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
