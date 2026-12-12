"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Two-pane layout on desktop; on mobile shows the list OR the open chat. */
export function MessagesFrame({ list, children }: { list: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const inChat = pathname !== "/messages";
  return (
    <div className="grid h-[calc(100dvh-8.5rem)] min-h-[480px] gap-5 md:grid-cols-[320px_1fr]">
      <aside className={cn("overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft", inChat && "hidden md:block")}>
        {list}
      </aside>
      <section className={cn("overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft", !inChat && "hidden md:block")}>
        {children}
      </section>
    </div>
  );
}
