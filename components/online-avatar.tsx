"use client";

import { useIsOnline } from "@/components/shell/realtime-provider";
import { UserAvatar } from "@/components/user-avatar";

export function OnlineAvatar({
  userId,
  name,
  src,
  className,
  showStatus = true,
}: {
  userId: string;
  name: string;
  src: string | null;
  className?: string;
  showStatus?: boolean;
}) {
  const online = useIsOnline(userId);
  return <UserAvatar name={name} src={src} seed={userId} className={className} online={showStatus ? online : undefined} />;
}
