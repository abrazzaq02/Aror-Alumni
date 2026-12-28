import type { SearchPerson } from "@/lib/types";

/** Escape user input for use inside a PostgREST ilike pattern. */
export function likePattern(input: string) {
  const cleaned = input
    .trim()
    .slice(0, 80)
    .replace(/[\\%_]/g, (m) => `\\${m}`);
  return `%${cleaned}%`;
}

/** Where a search result leads. Null when the viewer may not open that profile. */
export function personHref(p: Pick<SearchPerson, "id" | "can_open" | "academic_status">, userId: string) {
  if (p.id === userId) return "/profile";
  if (!p.can_open) return null;
  return p.academic_status === "alumni" ? `/alumni/${p.id}` : `/admin/users/${p.id}`;
}
