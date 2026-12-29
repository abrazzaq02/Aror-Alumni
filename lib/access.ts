import type { Profile } from "@/lib/types";

type Member = Pick<Profile, "status" | "academic_status">;

/** Approved student or alumnus: may open Community and Networking, Alumni and Search. Mirrors public.is_verified(). */
export const isVerified = (profile: Pick<Profile, "status">) => profile.status === "approved";

/** Enrolled students and alumni: may use messages. Mirrors public.can_chat(). */
export const canChat = (profile: Member) => isVerified(profile) && profile.academic_status !== "inactive";

/** Graduation confirmed: contact details and the alumni card. Mirrors public.is_alumni(). */
export const isAlumni = (profile: Member) => isVerified(profile) && profile.academic_status === "alumni";
