"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center p-8 text-center">
      <div className="grid size-20 place-items-center rounded-3xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-10" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-muted-foreground">{error.digest ? "An unexpected error occurred." : error.message}</p>
      <Button className="mt-6" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
