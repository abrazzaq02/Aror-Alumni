import type { PersonCardData } from "@/lib/types";

/** Escape user input for use inside a PostgREST ilike pattern. */
export function likePattern(input: string) {
  const cleaned = input
    .trim()
    .slice(0, 80)
    .replace(/[\\%_]/g, (m) => `\\${m}`);
  return `%${cleaned}%`;
}

/** Where a person's card leads. Admins open the student record. */
export function personHref(p: Pick<PersonCardData, "id" | "academic_status">, userId: string, isAdmin = false) {
  if (p.id === userId) return "/profile";
  if (p.academic_status === "alumni") return `/alumni/${p.id}`;
  return isAdmin ? `/admin/users/${p.id}` : `/family/${p.id}`;
}
