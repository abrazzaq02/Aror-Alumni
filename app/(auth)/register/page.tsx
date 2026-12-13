import type { Metadata } from "next";
import { AuthHeader } from "@/components/auth-header";
import { RegisterSteps } from "@/components/register-steps";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <AuthHeader title="Create your alumni account" subtitle="Use your official Aror University email to join." />
      <RegisterSteps current={1} />
      {error === "link_expired" && (
        <p role="alert" className="mb-4 rounded-xl bg-destructive/8 p-3 text-sm text-destructive">
          That verification link is invalid or has expired. Enter your details to get a new code.
        </p>
      )}
      <RegisterForm />
    </>
  );
}
