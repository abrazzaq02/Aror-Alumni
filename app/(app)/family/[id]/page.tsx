import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock, ShieldCheck } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { ProfileView } from "@/components/profile-view";
import { ReportButton } from "@/components/report-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireVerified } from "@/lib/auth";
import type { DirectoryProfile } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Student profile" };

export default async function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, role } = await requireVerified();
  if (id === user.id) redirect("/profile");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  // The view leaves out private details; a missing row means the profile is not visible.
  const { data: student, error } = await supabase.from("alumni_directory").select("*").eq("id", id).maybeSingle<DirectoryProfile>();
  if (error) throw new Error("Could not load this profile. Please try again.");
  if (!student) notFound();
  if (student.academic_status === "alumni") redirect(`/alumni/${id}`);
  // Only admins receive accounts that are not verified or no longer enrolled.
  if (student.status !== "approved" || student.academic_status === "inactive") redirect(`/admin/users/${id}`);

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/family">
          <ArrowLeft /> Family
        </Link>
      </Button>
      <ProfileView
        data={student}
        hiddenContact={!role}
        badges={
          <>
            <AcademicBadges status={student.academic_status} year={student.academic_year} />
            <Badge variant="teal">
              <ShieldCheck /> Verified
            </Badge>
          </>
        }
        footer={
          <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-5 text-sm shadow-soft">
            {student.last_seen_at && (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Clock className="size-4" /> Last active {timeAgo(student.last_seen_at)}
              </p>
            )}
            <ReportButton userId={student.id} name={student.full_name} />
          </div>
        }
      />
    </div>
  );
}
