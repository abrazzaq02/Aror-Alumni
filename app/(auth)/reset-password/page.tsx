import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeader } from "@/components/auth-header";
import { getAuthContext } from "@/lib/auth";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage() {
  const { user } = await getAuthContext();
  if (!user) redirect("/forgot-password?error=link_expired");
  return (
    <>
      <AuthHeader title="Choose a new password" subtitle={`Resetting the password for ${user.email}.`} />
      <ResetForm />
    </>
  );
}
