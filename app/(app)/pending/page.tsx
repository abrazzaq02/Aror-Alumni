import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Ban, GraduationCap, Hourglass, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hasCommunityAccess } from "@/lib/access";
import { requireOnboarded } from "@/lib/auth";

export const metadata: Metadata = { title: "Account status" };

export default async function PendingPage() {
  const { profile, role } = await requireOnboarded();
  if (hasCommunityAccess(profile, !!role)) redirect("/dashboard");

  const content = {
    approved: {
      icon: GraduationCap,
      color: "#0D9488",
      title: `The community opens for you in ${profile.graduation_year}`,
      text: "Your account is approved. The alumni community is for graduates, so the directory, batches and messaging unlock in your graduation year.",
    },
    pending: {
      icon: Hourglass,
      color: "#F59E0B",
      title: "Awaiting admin approval",
      text: "Thanks for joining! Your university email is verified. An administrator is now confirming your alumni status. Community features unlock once you're approved — we'll notify you.",
    },
    rejected: {
      icon: ShieldX,
      color: "#DC2626",
      title: "Alumni verification not approved",
      text: "An administrator could not verify your alumni status. If you believe this is a mistake, please contact the alumni office.",
    },
    suspended: {
      icon: Ban,
      color: "#DC2626",
      title: "Your account is suspended",
      text: "Your access to the alumni community has been suspended by an administrator.",
    },
  }[profile.status];

  const Icon = content.icon;
  return (
    <div className="mx-auto max-w-lg py-10 text-center animate-fade-up">
      <div className="mx-auto grid size-20 place-items-center rounded-3xl" style={{ backgroundColor: `${content.color}1a`, color: content.color }}>
        <Icon className="size-10" />
      </div>
      <h1 className="mt-6 font-display text-3xl font-semibold">{content.title}</h1>
      <p className="mt-3 text-muted-foreground">{content.text}</p>
      {profile.status_reason && (
        <p className="mt-4 rounded-xl bg-card p-4 text-sm shadow-soft">
          <strong>Note from admin:</strong> {profile.status_reason}
        </p>
      )}
      <div className="mt-8 flex justify-center gap-3">
        {(profile.status === "pending" || profile.status === "approved") && (
          <Button asChild variant="outline">
            <Link href="/profile">View my profile</Link>
          </Button>
        )}
        <form action="/auth/signout" method="post">
          <Button variant="ghost" type="submit">
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}
