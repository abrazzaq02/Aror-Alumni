import type { Metadata } from "next";
import { AuthHeader } from "@/components/auth-header";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <AuthHeader title="Forgot your password?" subtitle="Enter your university email and we'll send you a reset link." />
      <ForgotForm linkExpired={error === "link_expired"} />
    </>
  );
}
