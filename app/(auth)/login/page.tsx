import type { Metadata } from "next";
import { AuthHeader } from "@/components/auth-header";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <AuthHeader title="Login to your account" subtitle="See what's happening in the Aror alumni community." />
      <LoginForm next={next} />
    </>
  );
}
