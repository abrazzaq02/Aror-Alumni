"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { UserAvatar } from "@/components/user-avatar";
import { personHref } from "@/lib/search";
import { createClient } from "@/lib/supabase/client";
import type { SearchPerson } from "@/lib/types";

/** Search box with instant suggestions. Results come from search_people(), which applies the privacy rules. */
export function GlobalSearch({ userId, enabled }: { userId: string; enabled: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ q: string; total: number; items: SearchPerson[] } | null>(null);
  const box = useRef<HTMLFormElement>(null);
  const query = q.trim();

  useEffect(() => {
    if (query.length < 2) return;
    let stale = false;
    const t = setTimeout(async () => {
      const { data, error } = await createClient().rpc("search_people", { p_q: query, p_limit: 6 });
      if (stale) return;
      const result = data as { total: number; items: SearchPerson[] } | null;
      setFound({ q: query, total: error ? 0 : (result?.total ?? 0), items: error ? [] : (result?.items ?? []) });
    }, 200);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query]);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const current = found?.q === query ? found : null;
  const showPanel = open && query.length >= 2;

  return (
    <form
      ref={box}
      role="search"
      className="relative max-w-md flex-1"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        router.push(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
      }}
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search people…"
        disabled={!enabled}
        maxLength={80}
        className="h-10 w-full rounded-xl border border-border bg-white/80 pl-10 pr-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary/40 focus:ring-[3px] focus:ring-primary/10 disabled:opacity-60"
        aria-label="Search people"
      />
      {showPanel && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 min-w-72 overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
          {!current ? (
            <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Searching…
            </p>
          ) : current.items.length ? (
            <>
              <ul>
                {current.items.map((p) => {
                  const href = personHref(p, userId);
                  const row = (
                    <>
                      <UserAvatar name={p.full_name} src={p.avatar_url} seed={p.id} className="size-9" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.full_name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[p.batch_name, p.department].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <AcademicBadges status={p.academic_status === "graduation_eligible" ? "active" : p.academic_status} year={p.academic_year} />
                    </>
                  );
                  return (
                    <li key={p.id} className="border-b border-border/50">
                      {href ? (
                        <Link href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-background">
                          {row}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 px-3.5 py-2.5">{row}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <button type="submit" className="w-full cursor-pointer px-4 py-2.5 text-left text-sm font-semibold text-primary hover:bg-background">
                See all {current.total} results
              </button>
            </>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">Nobody found.</p>
          )}
        </div>
      )}
    </form>
  );
}
