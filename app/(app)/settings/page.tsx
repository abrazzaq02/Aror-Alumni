import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireOnboarded } from "@/lib/auth";
import type { Privacy } from "@/lib/types";
import { ChangePasswordForm } from "./change-password-form";
import { PrivacyForm } from "./privacy-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, user, profile } = await requireOnboarded();
  const { data: privacy } = await supabase.from("user_privacy").select("*").eq("user_id", user.id).single<Privacy>();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader icon={Settings} title="Settings" description="Control your privacy and account security." color="#64748B" />
      {privacy && <PrivacyForm initial={privacy} />}
      <section className="rounded-2xl border border-border/70 bg-card p-6 shadow-soft">
        <h2 className="text-lg font-bold">Account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <strong className="text-foreground">{profile.email}</strong>. Your university email cannot be changed.
        </p>
        <div className="mt-5">
          <ChangePasswordForm />
        </div>
      </section>
    </div>
  );
}
