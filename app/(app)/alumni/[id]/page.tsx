import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock, ShieldCheck } from "lucide-react";
import { AcademicBadges } from "@/components/academic-badges";
import { BlockButton } from "@/components/block-button";
import { ConnectionButton } from "@/components/connection-button";
import { ProfileView } from "@/components/profile-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isAlumni } from "@/lib/access";
import { requireVerified } from "@/lib/auth";
import type { ConnectionInfo, DirectoryProfile } from "@/lib/types";
import { timeAgo } from "@/lib/utils";
import { ReportButton } from "@/components/report-button";

export const metadata: Metadata = { title: "Alumni profile" };

export default async function AlumniProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await requireVerified();
  if (id === user.id) redirect("/profile");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  // The view enforces community access: if the row is missing, the profile is not visible to this user.
  const { data: alum } = await supabase.from("alumni_directory").select("*").eq("id", id).maybeSingle<DirectoryProfile>();
  if (!alum) notFound();
  // Only admins receive non-alumni rows; their record opens in the admin panel.
  if (alum.academic_status !== "alumni") redirect(`/admin/users/${id}`);
  const canConnect = isAlumni(profile);

  const [{ data: conn }, { data: block }] = canConnect
    ? await Promise.all([
        supabase.rpc("get_connection_status", { p_other: id }),
        supabase.from("user_blocks").select("blocked_id").eq("blocked_id", id).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];
  const connection = (conn ?? null) as ConnectionInfo | null;

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/alumni">
          <ArrowLeft /> Alumni
        </Link>
      </Button>
      <ProfileView
        data={alum}
        badges={
          <>
            <AcademicBadges status={alum.academic_status} year={alum.academic_year} />
            <Badge variant="teal">
              <ShieldCheck /> Verified
            </Badge>
          </>
        }
        actions={
          canConnect && !block ? (
            <ConnectionButton otherId={alum.id} otherName={alum.full_name} currentUserId={user.id} connection={connection} />
          ) : undefined
        }
        footer={
          <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-5 text-sm shadow-soft">
            {alum.last_seen_at && (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Clock className="size-4" /> Last active {timeAgo(alum.last_seen_at)}
              </p>
            )}
            {canConnect && !block && connection?.status !== "accepted" && (
              <p className="text-xs text-muted-foreground">
                Messaging is available after {alum.full_name.split(" ")[0]} accepts your chat request.
              </p>
            )}
            <ReportButton userId={alum.id} name={alum.full_name} />
            {canConnect && <BlockButton userId={alum.id} name={alum.full_name} blocked={!!block} />}
          </div>
        }
      />
    </div>
  );
}
