import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Settings, ShieldCheck } from "lucide-react";
import { ProfileView } from "@/components/profile-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireOnboarded } from "@/lib/auth";
import type { Batch } from "@/lib/types";

export const metadata: Metadata = { title: "My Profile" };

const STATUS_BADGE = {
  approved: { variant: "success", label: "Verified alumni" },
  pending: { variant: "warning", label: "Pending approval" },
  rejected: { variant: "danger", label: "Not approved" },
  suspended: { variant: "danger", label: "Suspended" },
} as const;

export default async function MyProfilePage() {
  const { supabase, profile } = await requireOnboarded();
  const { data: batch } = profile.batch_id
    ? await supabase.from("batches").select("name,slug,color").eq("id", profile.batch_id).maybeSingle<Pick<Batch, "name" | "slug" | "color">>()
    : { data: null };

  const sb = STATUS_BADGE[profile.status];

  return (
    <ProfileView
      data={{
        ...profile,
        batch_name: batch?.name ?? null,
        batch_slug: batch?.slug ?? null,
        batch_color: batch?.color ?? null,
      }}
      badges={
        <Badge variant={sb.variant}>
          <ShieldCheck /> {sb.label}
        </Badge>
      }
      actions={
        <>
          <Button asChild>
            <Link href="/profile/edit">
              <Pencil /> Edit profile
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/settings">
              <Settings /> Settings
            </Link>
          </Button>
        </>
      }
    />
  );
}
