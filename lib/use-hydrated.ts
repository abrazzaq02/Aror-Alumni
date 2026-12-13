"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during server render and hydration, true afterwards.
 * Use it for anything that depends on the viewer's clock or time zone
 * (the server on Vercel runs in UTC, users are in Pakistan), so the
 * server HTML never disagrees with the browser.
 */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
