import type { Metadata } from "next";
import Link from "next/link";
import { IdCard, Pencil, Settings, ShieldCheck } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { ProfileView } from "@/components/profile-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isAlumni } from "@/lib/access";
import { requireOnboarded } from "@/lib/auth";
import type { DirectoryProfile } from "@/lib/types";

export const metadata: Metadata = { title: "My Profile" };

const STATUS_BADGE = {
  approved: { variant: "success", label: "Verified" },
  pending: { variant: "warning", label: "Pending approval" },
  rejected: { variant: "danger", label: "Not approved" },
  suspended: { variant: "danger", label: "Suspended" },
} as const;

export default async function MyProfilePage() {
  const { supabase, profile } = await requireOnboarded();
  // The owner's row of the directory view, with batch and faculty names.
  const { data, error } = await supabase.from("alumni_directory").select("*").eq("id", profile.id).single<DirectoryProfile>();
  if (error) throw new Error("Could not load your profile. Please try again.");

  const sb = STATUS_BADGE[profile.status];

  return (
    <ProfileView
      data={data}
      badges={
        <>
          <AcademicBadges status={profile.academic_status} year={profile.academic_year} />
          <Badge variant={sb.variant}>
            <ShieldCheck /> {sb.label}
          </Badge>
        </>
      }
      actions={
        <>
          <Button asChild>
            <Link href="/profile/edit">
              <Pencil /> Edit profile
            </Link>
          </Button>
          {isAlumni(profile) && (
            <Button asChild variant="teal">
              <Link href="/alumni-card">
                <IdCard /> Alumni card
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/settings">
              <Settings /> Settings
            </Link>
          </Button>
        </>
      }
      footer={
        profile.status === "approved" && !(profile.batch_id && profile.department_id && profile.registration_number) ? (
          <p className="rounded-2xl border border-brand-orange/30 bg-brand-orange/8 p-4 text-sm">
            Some academic details are missing.{" "}
            <Link href="/profile/edit" className="font-semibold text-primary underline">
              Add them now
            </Link>
            .
          </p>
        ) : undefined
      }
    />
  );
}
