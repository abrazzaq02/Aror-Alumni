import type { Metadata } from "next";
import { AuthHeader } from "@/components/auth-header";
import { RegisterSteps } from "@/components/register-steps";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <AuthHeader title="Create your alumni account" subtitle="Use your official Aror University email to join." />
      <RegisterSteps current={1} />
      <RegisterForm />
    </>
  );
}
