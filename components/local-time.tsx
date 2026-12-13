"use client";

import { chatTime, dayLabel, timeAgo } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { format } from "date-fns";

const formatters = {
  ago: (d: string) => timeAgo(d),
  chat: (d: string) => chatTime(d),
  day: (d: string) => dayLabel(d),
  clock: (d: string) => format(new Date(d), "HH:mm"),
};

/** Renders a date in the viewer's own time zone, without hydration mismatches. */
export function LocalTime({ date, kind = "ago" }: { date?: string | null; kind?: keyof typeof formatters }) {
  const hydrated = useHydrated();
  if (!date) return null;
  return (
    <time dateTime={date} suppressHydrationWarning>
      {hydrated ? formatters[kind](date) : ""}
    </time>
  );
}
