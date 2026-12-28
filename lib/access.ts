import type { Profile } from "@/lib/types";

type Member = Pick<Profile, "status" | "academic_status">;

/** Approved student or alumnus: may open Family, Alumni and Search. Mirrors public.is_verified(). */
export const isVerified = (profile: Pick<Profile, "status">) => profile.status === "approved";

/** Graduation confirmed: may also use chat and chat requests. Mirrors public.is_alumni(). */
export const isAlumni = (profile: Member) => isVerified(profile) && profile.academic_status === "alumni";
