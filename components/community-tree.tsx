"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, ChevronDown, GraduationCap, Loader2, Search, SearchX, Users, X } from "lucide-react";
import { BatchCap } from "@/components/batch-cap";
import { EmptyState } from "@/components/empty-state";
import { PersonCard } from "@/components/person-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { likePattern } from "@/lib/search";
import { createClient } from "@/lib/supabase/client";
import type { PersonCardData, TreeNode } from "@/lib/types";
import { cn } from "@/lib/utils";

type Kind = "family" | "alumni";
const PAGE = 24;
const NONE = "none";

const CARD = "id,full_name,avatar_url,batch_name,batch_color,department,academic_status,academic_year";

/** Loads people of one program, or name matches, a page at a time. */
function usePeople(kind: Kind, filter: { batch?: string; department?: string; q?: string }) {
  const { batch, department, q } = filter;
  const [people, setPeople] = useState<PersonCardData[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const request = useRef(0);

  const load = useCallback(
    async (from: number) => {
      const id = ++request.current;
      setState("loading");
      let req = createClient()
        .from(kind === "alumni" ? "alumni_directory" : "family_directory")
        .select(kind === "alumni" ? `${CARD},graduation_year` : CARD, { count: "exact" });
      if (kind === "alumni") req = req.eq("academic_status", "alumni");
      if (batch) req = batch === NONE ? req.is("batch_id", null) : req.eq("batch_id", batch);
      if (department) req = department === NONE ? req.is("department_id", null) : req.eq("department_id", department);
      if (q) req = req.ilike("full_name", likePattern(q));
      const { data, count, error } = await req.order("full_name").order("id").range(from, from + PAGE - 1);
      if (id !== request.current) return; // a newer search replaced this one
      if (error) return setState("error");
      const rows = (data ?? []) as unknown as PersonCardData[];
      setPeople((prev) => (from ? [...prev, ...rows] : rows));
      setTotal(count ?? 0);
      setState("ready");
    },
    [kind, batch, department, q],
  );

  useEffect(() => {
    const t = setTimeout(() => load(0), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  return { people, total, state, more: () => load(people.length), retry: () => load(0) };
}

function PeopleGrid({ kind, userId, isAdmin, ...filter }: { kind: Kind; userId: string; isAdmin: boolean; batch?: string; department?: string; q?: string }) {
  const { people, total, state, more, retry } = usePeople(kind, filter);

  if (state === "error" && !people.length)
    return (
      <p className="flex items-center gap-3 py-4 text-sm text-destructive" role="alert">
        Could not load this list.
        <Button size="sm" variant="outline" onClick={retry}>
          Try again
        </Button>
      </p>
    );
  if (state === "loading" && !people.length)
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  if (!people.length)
    return filter.q ? (
      <EmptyState icon={SearchX} title="Nobody found" description="Try another name or clear the filters." />
    ) : (
      <p className="py-3 text-sm text-muted-foreground">Nobody here yet.</p>
    );

  return (
    <div className="space-y-4">
      {filter.q && (
        <p className="text-sm text-muted-foreground" role="status">
          {total} {total === 1 ? "person" : "people"} found
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {people.map((p) => (
          <PersonCard
            key={p.id}
            person={p}
            href={
              p.id === userId ? "/profile" : kind === "alumni" ? `/alumni/${p.id}` : isAdmin ? `/admin/users/${p.id}` : null
            }
          />
        ))}
      </div>
      {people.length < total && (
        <div className="text-center">
          <Button variant="outline" size="sm" onClick={more} disabled={state === "loading"}>
            {state === "loading" && <Loader2 className="animate-spin" />} Show more ({total - people.length} left)
          </Button>
        </div>
      )}
    </div>
  );
}

export function CommunityTree({
  kind,
  nodes,
  userId,
  isAdmin,
  myBatchId,
}: {
  kind: Kind;
  nodes: TreeNode[];
  userId: string;
  isAdmin: boolean;
  myBatchId: string | null;
}) {
  const [q, setQ] = useState("");
  const [batch, setBatch] = useState("");
  const [department, setDepartment] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set(myBatchId ? [myBatchId] : []));

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const batches = useMemo(() => {
    const map = new Map<string, { id: string; name: string; color: string; nodes: TreeNode[]; count: number }>();
    for (const n of nodes) {
      const id = n.batch_id ?? NONE;
      const b = map.get(id) ?? { id, name: n.batch ?? "Batch not set", color: n.color ?? "#64748B", nodes: [], count: 0 };
      b.nodes.push(n);
      b.count += n.count;
      map.set(id, b);
    }
    return [...map.values()];
  }, [nodes]);

  const departments = useMemo(
    () =>
      [...new Map(nodes.filter((n) => n.department_id && (!batch || n.batch_id === batch)).map((n) => [n.department_id!, n.department!]))].sort(
        (a, b) => a[1].localeCompare(b[1]),
      ),
    [nodes, batch],
  );

  const query = q.trim();
  const noun = kind === "alumni" ? "alumni" : "students";
  const shown = batches
    .filter((b) => !batch || b.id === batch)
    .map((b) => {
      const list = b.nodes.filter((n) => !department || n.department_id === department);
      return { ...b, nodes: list, count: list.reduce((sum, n) => sum + n.count, 0) };
    })
    .filter((b) => b.nodes.length);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-[1fr_200px_260px_auto]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${noun} by name…`} className="pl-10" aria-label={`Search ${noun}`} />
        </div>
        <NativeSelect
          value={batch}
          aria-label="Batch"
          onChange={(e) => {
            const value = e.target.value;
            setBatch(value);
            if (value) setOpen((prev) => new Set(prev).add(value));
            if (value && department && !nodes.some((n) => n.batch_id === value && n.department_id === department)) setDepartment("");
          }}
        >
          <option value="">All batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department or program">
          <option value="">All departments</option>
          {departments.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </NativeSelect>
        {(q || batch || department) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setQ("");
              setBatch("");
              setDepartment("");
            }}
          >
            <X /> Clear
          </Button>
        )}
      </div>

      {query ? (
        <PeopleGrid kind={kind} userId={userId} isAdmin={isAdmin} q={query} batch={batch || undefined} department={department || undefined} />
      ) : shown.length ? (
        shown.map((b) => {
          const isOpen = open.has(b.id);
          const filled = b.nodes.filter((n) => n.count > 0);
          const empty = b.nodes.filter((n) => n.count === 0 && n.department);
          return (
            <section key={b.id} className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-soft">
              <h2>
                <button
                  type="button"
                  onClick={() => toggle(b.id)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center gap-4 p-4 text-left transition-colors hover:bg-background/60 sm:p-5"
                  style={{ background: `linear-gradient(100deg, ${b.color}24, transparent 70%)` }}
                >
                  <BatchCap color={b.color} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-xl font-semibold">{b.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {filled.length} {filled.length === 1 ? "program" : "programs"} with {noun}
                    </span>
                  </span>
                  <Count value={b.count} noun={noun} />
                  <ChevronDown className={cn("size-5 shrink-0 transition-transform", isOpen && "rotate-180")} />
                </button>
              </h2>
              {isOpen && (
                <div className="space-y-2 border-t border-border/60 p-3 sm:p-4">
                  {filled.map((n) => {
                    const key = `${b.id}/${n.department_id ?? NONE}`;
                    const deptOpen = open.has(key) || !!department;
                    return (
                      <div key={key} className="rounded-2xl border border-border/60 bg-background/50">
                        <h3>
                          <button
                            type="button"
                            onClick={() => toggle(key)}
                            aria-expanded={deptOpen}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3.5 text-left hover:bg-white/70"
                          >
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-purple/12 text-brand-purple">
                              <Building2 className="size-4.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold">{n.department ? `${n.degree} ${n.department}` : "Program not set"}</span>
                              {n.faculty && <span className="block truncate text-xs text-muted-foreground">Faculty of {n.faculty}</span>}
                            </span>
                            <Count value={n.count} noun={noun} />
                            <ChevronDown className={cn("size-4 shrink-0 transition-transform", deptOpen && "rotate-180")} />
                          </button>
                        </h3>
                        {deptOpen && (
                          <div className="border-t border-border/50 p-3.5">
                            <PeopleGrid kind={kind} userId={userId} isAdmin={isAdmin} batch={b.id} department={n.department_id ?? NONE} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {empty.length > 0 && (
                    <p className="px-2 py-1.5 text-xs leading-relaxed text-muted-foreground">
                      <strong className="font-semibold">No {noun} yet:</strong> {empty.map((n) => n.department).join(", ")}
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })
      ) : (
        <EmptyState
          icon={GraduationCap}
          title={kind === "alumni" ? "No alumni yet" : "No students yet"}
          description={
            kind === "alumni"
              ? "Graduates appear here once the university confirms their graduation."
              : "Verified students appear here under their batch and program."
          }
        />
      )}
    </div>
  );
}

function Count({ value, noun }: { value: number; noun: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold shadow-xs" aria-label={`${value} ${noun}`}>
      <Users className="size-3.5 text-muted-foreground" /> {value}
    </span>
  );
}
