"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { Briefcase, Building2, CalendarDays, GraduationCap, Loader2, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

export function DirectoryFilters({
  batches,
  departments,
  showBatch = true,
  listParam = false,
}: {
  batches: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  showBatch?: boolean;
  /** Keeps /alumni on its detailed list when every filter is cleared. */
  listParam?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [expanded, setExpanded] = useState(
    !!(params.get("department") || params.get("year") || params.get("profession") || params.get("city") || params.get("batch")),
  );
  const [values, setValues] = useState({
    q: params.get("q") ?? "",
    batch: params.get("batch") ?? "",
    department: params.get("department") ?? "",
    year: params.get("year") ?? "",
    profession: params.get("profession") ?? "",
    city: params.get("city") ?? "",
  });

  function apply(next = values) {
    const sp = new URLSearchParams(listParam ? { view: "list" } : undefined);
    Object.entries(next).forEach(([k, v]) => v.trim() && sp.set(k, v.trim()));
    start(() => router.push(`${pathname}${sp.size ? `?${sp}` : ""}`));
  }

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  const active = Object.entries(values).filter(([k, v]) => k !== "q" && v).length;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={values.q} onChange={set("q")} placeholder="Search by name…" className="pl-10" aria-label="Search by name" />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setExpanded((e) => !e)}>
            <SlidersHorizontal /> Filters
            {active > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] text-white">{active}</span>}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Search />} Search
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-2 lg:grid-cols-5 animate-fade-up">
          {showBatch && (
            <FilterField icon={GraduationCap} color="#F59E0B" label="Batch">
              <NativeSelect value={values.batch} onChange={set("batch")} aria-label="Batch">
                <option value="">All batches</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
          )}
          <FilterField icon={Building2} color="#8B5CF6" label="Department">
            <NativeSelect value={values.department} onChange={set("department")} aria-label="Department">
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id}>{d.name}</option>
              ))}
            </NativeSelect>
          </FilterField>
          <FilterField icon={CalendarDays} color="#3B82F6" label="Graduation year">
            <Input type="number" min={1990} max={2100} value={values.year} onChange={set("year")} placeholder="Any" aria-label="Graduation year" />
          </FilterField>
          <FilterField icon={Briefcase} color="#0D9488" label="Profession">
            <Input value={values.profession} onChange={set("profession")} placeholder="e.g. Architect" aria-label="Profession" />
          </FilterField>
          <FilterField icon={MapPin} color="#F97316" label="City">
            <Input value={values.city} onChange={set("city")} placeholder="e.g. Karachi" aria-label="City" />
          </FilterField>
          {active > 0 && (
            <div className="sm:col-span-2 lg:col-span-5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  const cleared = { q: values.q, batch: "", department: "", year: "", profession: "", city: "" };
                  setValues(cleared);
                  apply(cleared);
                }}
              >
                <X /> Clear filters
              </Button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}

function FilterField({
  icon: Icon,
  color,
  label,
  children,
}: {
  icon: typeof MapPin;
  color: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <Icon className="size-3.5" style={{ color }} /> {label}
      </span>
      {children}
    </label>
  );
}
