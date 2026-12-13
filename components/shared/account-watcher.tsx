"use client";

/**
 * Reloads this tab when another tab logs out or switches account, so an old
 * tab never keeps showing (or editing) the previous person's data. The proxy
 * blocks such writes anyway (lib/api/api-fetch.ts); this makes the screen
 * catch up straight away instead of on the next save.
 */

import { useEffect } from "react";
import { onAccountChange } from "@/lib/auth/account-local-data";

export function AccountWatcher() {
  useEffect(() => onAccountChange(() => window.location.reload()), []);
  return null;
}
