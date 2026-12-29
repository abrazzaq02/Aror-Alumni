import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesIndex() {
  return (
    <div className="flex h-full flex-col items-center justify-center p-8 text-center">
      <div className="grid size-20 place-items-center rounded-3xl bg-brand-teal/12 text-brand-teal">
        <MessagesSquare className="size-10" />
      </div>
      <h1 className="mt-5 font-display text-2xl font-semibold">Your private conversations</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Select a chat to start messaging. Send a request to an alumni member. When they accept, the chat opens here.
      </p>
      <div className="mt-6 flex gap-2">
        <Button asChild variant="teal">
          <Link href="/alumni">Find alumni</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/requests">Message requests</Link>
        </Button>
      </div>
    </div>
  );
}
