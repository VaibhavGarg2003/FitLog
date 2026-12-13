/**
 * apiFetch — fetch for the app's own /api routes, pinned to this tab's account
 * ════════════════════════════════════════════════════════════════════════════
 *
 * THE BUG IT CLOSES (launch audit N5): auth lives in cookies shared by every
 * tab. Log out in tab B and log in as someone else, and tab A — still showing
 * account A — now sends account B's cookies. A food or weight saved in tab A
 * landed in account B.
 *
 * HOW: the app shell renders the signed-in user id as `data-fitlog-account`
 * (app/(app)/layout.tsx). Every apiFetch call sends it in the expected-user
 * header; the proxy refuses any /api request whose header names a different
 * user than the cookies do (proxy.ts), and marks that refusal so this tab
 * reloads itself — showing whoever is really signed in now.
 *
 * Outside the app shell (login, onboarding) there is no attribute and this is
 * plain fetch.
 */

import {
  ACCOUNT_CHANGED_HEADER,
  EXPECTED_USER_HEADER,
} from "@/lib/utils/expected-user";

/** The account this page was rendered for, or null outside the app shell. */
export function currentAccountId(): string | null {
  if (typeof document === "undefined") return null;
  const marker = document.querySelector<HTMLElement>("[data-fitlog-account]");
  return marker?.dataset.fitlogAccount || null;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const account = currentAccountId();
  if (!account) return fetch(input, init);

  const headers = new Headers(init.headers);
  if (!headers.has(EXPECTED_USER_HEADER)) headers.set(EXPECTED_USER_HEADER, account);

  const response = await fetch(input, { ...init, headers });
  if (response.headers.get(ACCOUNT_CHANGED_HEADER) === "1") {
    // A different account is signed in now. Reload rather than act as them.
    window.location.reload();
  }
  return response;
}
