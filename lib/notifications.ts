import type { Notification } from "@/lib/types";

/** The database text still uses "Family", the earlier name of Community and Networking. */
export function notificationBody(n: Pick<Notification, "type" | "body">) {
  return n.type === "graduation_eligible" ? n.body?.replace(/\bFamily\b/, "Community and Networking") : n.body;
}
