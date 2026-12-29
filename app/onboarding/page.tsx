import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PartyPopper } from "lucide-react";
import { AvatarUpload } from "@/components/avatar-upload";
import { Logo } from "@/components/logo";
import { ProfileForm } from "@/components/profile-form";
import { requireUser } from "@/lib/auth";
import { loadPrograms } from "@/lib/programs";
import type { Batch } from "@/lib/types";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const { supabase, profile } = await requireUser();
  if (profile.onboarding_completed) redirect("/dashboard");

  const [{ data: batches }, programs] = await Promise.all([
    supabase
    .from("batches")
    .select("id,name,slug,season,year,color,description,is_active")
    .eq("is_active", true)
    .order("year", { ascending: false }),
    loadPrograms(supabase),
  ]);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Logo size={36} href={null} />
          <form action="/auth/signout" method="post">
            <button className="text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8 flex items-start gap-4 animate-fade-up">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-orange/15 text-brand-orange">
            <PartyPopper className="size-7" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">Welcome, {profile.full_name.split(" ")[0] || "there"}!</h1>
            <p className="mt-1 text-muted-foreground">
              Let&apos;s set up your profile. An admin verifies it, then you join your batch in Community and Networking.
            </p>
          </div>
        </div>
        <div className="mb-6 rounded-2xl border border-border/70 bg-card p-6 shadow-soft">
          <AvatarUpload userId={profile.id} name={profile.full_name} initialUrl={profile.avatar_url} />
        </div>
        <ProfileForm profile={profile} batches={(batches ?? []) as Batch[]} programs={programs} mode="onboarding" />
      </main>
    </div>
  );
}
