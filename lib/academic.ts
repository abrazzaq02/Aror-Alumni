import type { AcademicStatus } from "@/lib/types";

export function ordinal(n: number) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

export const yearLabel = (year: number | null | undefined) => (year ? `${ordinal(year)} Year` : "Active Student");

export function academicLabel(status: AcademicStatus, year: number | null | undefined) {
  if (status === "alumni") return "Alumni";
  if (status === "inactive") return "Not enrolled";
  if (status === "graduation_eligible") return "Eligible for graduation";
  return yearLabel(year);
}

/** "December 2026" from a yyyy-mm-dd date, without any time-zone shift. */
export function monthYear(date: string | null | undefined) {
  if (!date) return null;
  return new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "f23ari02@aror.edu.pk" → "F23ARI02": a starting value the student can correct. */
export function registrationFromEmail(email: string) {
  const local = email.split("@")[0];
  return /^[a-z]{1,3}\d{2}[a-z]+\d+$/i.test(local) ? local.toUpperCase() : "";
}
