import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeader } from "@/components/auth-header";
import { getAuthContext } from "@/lib/auth";
import { OTP_LENGTH, isUniversityEmail } from "@/lib/validation";
import { VerifyFlow } from "./verify-flow";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyOtpPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; name?: string; step?: string }>;
}) {
  const sp = await searchParams;
  const { user, profile } = await getAuthContext();

  // Signed-in user who verified their email but has not set a password yet.
  if (user && profile) {
    if (profile.registration_completed) redirect("/dashboard");
    return (
      <>
        <AuthHeader title="Almost there!" subtitle="Your email is verified. Create a password to finish." />
        <VerifyFlow email={profile.email} fullName={profile.full_name} initialStep="password" />
      </>
    );
  }

  const email = (sp.email ?? "").toLowerCase();
  if (!isUniversityEmail(email)) redirect("/register");

  return (
    <>
      <AuthHeader title="Verify your university email" subtitle={`Enter the ${OTP_LENGTH}-digit code we sent to ${email}.`} />
      <VerifyFlow email={email} fullName={sp.name ?? ""} initialStep="otp" />
    </>
  );
}
