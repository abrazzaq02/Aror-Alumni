"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

export function DashboardToasts() {
  const params = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    if (params.get("welcome")) toast.success("Your alumni profile is ready. Welcome aboard!");
    if (params.get("passwordUpdated")) toast.success("Your password has been updated.");
    if (params.get("welcome") || params.get("passwordUpdated")) router.replace("/dashboard");
  }, [params, router]);
  return null;
}
