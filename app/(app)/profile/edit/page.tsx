import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { AvatarUpload } from "@/components/avatar-upload";
import { PageHeader } from "@/components/page-header";
import { ProfileForm } from "@/components/profile-form";
import { Button } from "@/components/ui/button";
import { requireOnboarded } from "@/lib/auth";
import { loadPrograms } from "@/lib/programs";
import type { Batch } from "@/lib/types";

export const metadata: Metadata = { title: "Edit Profile" };

export default async function EditProfilePage() {
  const { supabase, profile } = await requireOnboarded();
  const [{ data: batches }, programs] = await Promise.all([
    supabase
    .from("batches")
    .select("id,name,slug,season,year,color,description,is_active")
    .or(`is_active.eq.true${profile.batch_id ? `,id.eq.${profile.batch_id}` : ""}`)
    .order("year", { ascending: false }),
    loadPrograms(supabase),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        icon={Pencil}
        title="Edit profile"
        description="Keep your information up to date so people can find you."
        color="#8B5CF6"
        actions={
          <Button asChild variant="ghost">
            <Link href="/profile">
              <ArrowLeft /> Back to profile
            </Link>
          </Button>
        }
      />
      <div className="mb-6 rounded-2xl border border-border/70 bg-card p-6 shadow-soft">
        <AvatarUpload userId={profile.id} name={profile.full_name} initialUrl={profile.avatar_url} />
      </div>
      <ProfileForm profile={profile} batches={(batches ?? []) as Batch[]} programs={programs} mode="edit" />
    </div>
  );
}
