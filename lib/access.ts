import type { Profile } from "@/lib/types";

/** Current year in Pakistan, matching is_approved() in the database. */
const currentYear = () =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Karachi", year: "numeric" }).format(new Date()));

/**
 * Community access: approved by an admin and graduated. Students can register
 * but wait until their graduation year; admins are exempt.
 * Mirrors public.is_approved(), which enforces it.
 */
export function hasCommunityAccess(profile: Pick<Profile, "status" | "graduation_year">, isAdmin: boolean) {
  if (profile.status !== "approved") return false;
  return isAdmin || (profile.graduation_year !== null && profile.graduation_year <= currentYear());
}
