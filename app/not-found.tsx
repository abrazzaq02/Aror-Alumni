import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center p-8 text-center">
      <div className="grid size-20 place-items-center rounded-3xl bg-brand-purple/12 text-brand-purple">
        <Compass className="size-10" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 max-w-sm text-muted-foreground">
        This page doesn&apos;t exist, or you don&apos;t have permission to view it.
      </p>
      <Button asChild className="mt-6">
        <Link href="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
