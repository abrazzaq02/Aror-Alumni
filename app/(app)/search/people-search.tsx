"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Search, SearchX, X } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PersonCard } from "@/components/person-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ordinal } from "@/lib/academic";
import type { FilterOptions } from "@/lib/programs";
import { personHref } from "@/lib/search";
import { createClient } from "@/lib/supabase/client";
import type { SearchPerson } from "@/lib/types";

const EMPTY = { q: "", batch: "", department: "", faculty: "", enrolled: "", graduates: "", status: "" };
type Values = typeof EMPTY;
const PAGE = 24;
const year = (v: string) => (/^\d{4}$/.test(v) ? Number(v) : null);
const uuid = (v: string) => (/^[0-9a-f-]{36}$/i.test(v) ? v : null);

export function PeopleSearch({
  options,
  userId,
  isAdmin,
  initial,
}: {
  options: FilterOptions;
  userId: string;
  isAdmin: boolean;
  initial: Partial<Values>;
}) {
  const [v, setV] = useState<Values>({ ...EMPTY, ...initial });
  const [items, setItems] = useState<SearchPerson[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const request = useRef(0);

  const load = useCallback(
    async (offset: number) => {
      const id = ++request.current;
      setState("loading");
      const { data, error } = await createClient().rpc("search_people", {
        p_q: v.q.trim() || null,
        p_batch: uuid(v.batch),
        p_department: uuid(v.department),
        p_faculty: uuid(v.faculty),
        p_enrollment_year: year(v.enrolled),
        p_graduation_year: year(v.graduates),
        p_status: v.status || null,
        p_limit: PAGE,
        p_offset: offset,
      });
      if (id !== request.current) return;
      if (error) return setState("error");
      const result = data as { total: number; items: SearchPerson[] };
      setItems((prev) => (offset ? [...prev, ...result.items] : result.items));
      if (!offset || result.total) setTotal(result.total);
      setState("ready");
    },
    [v],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      load(0);
      // Keep the address shareable without reloading the page.
      const sp = new URLSearchParams(Object.entries(v).filter(([, value]) => value.trim()));
      window.history.replaceState(null, "", sp.size ? `/search?${sp}` : "/search");
    }, 250);
    return () => clearTimeout(t);
  }, [load, v]);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((prev) => ({ ...prev, [k]: e.target.value }));
  const filtered = Object.values(v).some(Boolean);

  return (
    <div className="space-y-6">
      <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input autoFocus value={v.q} onChange={set("q")} maxLength={80} placeholder={isAdmin ? "Name, registration number, email, batch, program…" : "Name, batch, program, year…"} className="pl-10" aria-label="Search people" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <NativeSelect value={v.batch} onChange={set("batch")} aria-label="Batch">
            <option value="">All batches</option>
            {options.batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={v.faculty} onChange={set("faculty")} aria-label="Faculty">
            <option value="">All faculties</option>
            {options.faculties.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={v.department} onChange={set("department")} aria-label="Department or program">
            <option value="">All departments</option>
            {options.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={v.status} onChange={set("status")} aria-label="Academic status">
            <option value="">Any status</option>
            <option value="active">Active students</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={`year-${n}`}>
                {ordinal(n)} Year
              </option>
            ))}
            <option value="alumni">Alumni</option>
            {isAdmin && <option value="graduation_eligible">Eligible for graduation</option>}
            {isAdmin && <option value="inactive">Not enrolled</option>}
          </NativeSelect>
          <Input inputMode="numeric" maxLength={4} value={v.enrolled} onChange={set("enrolled")} placeholder="Enrollment year" aria-label="Enrollment year" />
          <Input inputMode="numeric" maxLength={4} value={v.graduates} onChange={set("graduates")} placeholder="Graduation year" aria-label="Graduation year" />
        </div>
        <div className="flex min-h-9 items-center justify-between text-sm text-muted-foreground">
          <p role="status" className="flex items-center gap-2">
            {state === "loading" ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Searching…
              </>
            ) : state === "ready" ? (
              `${total} ${total === 1 ? "person" : "people"} found`
            ) : null}
          </p>
          {filtered && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setV(EMPTY)}>
              <X /> Clear all
            </Button>
          )}
        </div>
      </div>

      {state === "error" ? (
        <EmptyState
          icon={SearchX}
          color="#DC2626"
          title="Search did not work"
          description="Please check your connection and try again."
          action={
            <Button variant="outline" onClick={() => load(0)}>
              Try again
            </Button>
          }
        />
      ) : items.length ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((p) => (
              <PersonCard key={p.id} person={p} href={personHref(p, userId, isAdmin)} note={p.registration_number ?? undefined} />
            ))}
          </div>
          {items.length < total && (
            <div className="text-center">
              <Button variant="outline" onClick={() => load(items.length)} disabled={state === "loading"}>
                Show more
              </Button>
            </div>
          )}
        </>
      ) : state === "loading" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <EmptyState icon={SearchX} title="Nobody found" description="Try fewer words or clear some filters." />
      )}
    </div>
  );
}
