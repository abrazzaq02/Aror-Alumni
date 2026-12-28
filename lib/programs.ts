import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Program } from "@/lib/types";

/** Programs each batch offers, as set by admins. */
export async function loadPrograms(supabase: SupabaseClient): Promise<Program[]> {
  const { data, error } = await supabase
    .from("batch_departments")
    .select("batch_id, departments!inner(id,name,degree_title,duration_years,is_active,faculties(name))")
    .eq("is_active", true)
    .eq("departments.is_active", true);
  if (error) throw new Error("Could not load the programs. Please try again.");
  type Row = {
    batch_id: string;
    departments: { id: string; name: string; degree_title: string; duration_years: number; faculties: { name: string } | null };
  };
  return ((data ?? []) as unknown as Row[])
    .map(({ batch_id, departments: d }) => ({
      batch_id,
      id: d.id,
      name: d.name,
      degree: d.degree_title,
      duration: d.duration_years,
      faculty: d.faculties?.name ?? "Other",
    }))
    .sort((a, b) => a.faculty.localeCompare(b.faculty) || a.name.localeCompare(b.name));
}

export interface FilterOptions {
  batches: { id: string; name: string; year: number }[];
  departments: { id: string; name: string }[];
  faculties: { id: string; name: string }[];
}

export async function loadFilterOptions(supabase: SupabaseClient): Promise<FilterOptions> {
  const [batches, departments, faculties] = await Promise.all([
    supabase.from("batches").select("id,name,year").order("year", { ascending: false }),
    supabase.from("departments").select("id,name").order("name"),
    supabase.from("faculties").select("id,name").order("name"),
  ]);
  return { batches: batches.data ?? [], departments: departments.data ?? [], faculties: faculties.data ?? [] };
}
