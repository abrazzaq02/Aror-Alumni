"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cancelConnection, respondConnectionRequest } from "@/app/actions/connections";
import { BlockButton } from "@/components/block-button";
import { OnlineAvatar } from "@/components/online-avatar";
import { Button } from "@/components/ui/button";
import { LocalTime } from "@/components/local-time";

export function RequestRow({
  requestId,
  direction,
  message,
  createdAt,
  person,
}: {
  requestId: string;
  direction: "sent" | "received";
  message: string | null;
  createdAt: string;
  person: { id: string; name: string; avatar: string | null; subtitle: string };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft transition-shadow hover:shadow-lift sm:flex-row sm:items-center animate-fade-up">
      <Link href={`/alumni/${person.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <OnlineAvatar userId={person.id} name={person.name} src={person.avatar} className="size-12" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{person.name}</p>
          {person.subtitle && <p className="truncate text-xs text-muted-foreground">{person.subtitle}</p>}
          {message && <p className="mt-1 whitespace-pre-wrap break-words rounded-2xl rounded-bl-md bg-[#FAEFC9] px-3.5 py-2 text-sm">{message}</p>}
          <p className="mt-1 text-[11px] text-muted-foreground"><LocalTime date={createdAt} /></p>
        </div>
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        {direction === "received" ? (
          <>
            <Button
              variant="success"
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await respondConnectionRequest(requestId, true);
                  if (!res.ok) return void toast.error(res.error);
                  toast.success(res.message);
                  if (res.data?.conversationId) router.push(`/messages/${res.data.conversationId}`);
                  else router.refresh();
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Check />} Accept
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await respondConnectionRequest(requestId, false);
                  if (res.ok) toast.success(res.message);
                  else toast.error(res.error);
                  router.refresh();
                })
              }
            >
              <X /> Decline
            </Button>
            <BlockButton userId={person.id} name={person.name} blocked={false} />
          </>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await cancelConnection(requestId, person.id);
                if (res.ok) toast.success("Request cancelled");
                else toast.error(res.error);
                router.refresh();
              })
            }
          >
            {pending ? <Loader2 className="animate-spin" /> : <X />} Cancel request
          </Button>
        )}
      </div>
    </li>
  );
}
