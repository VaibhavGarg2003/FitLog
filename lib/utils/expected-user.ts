/**
 * Expected-user guard — a tab may only act as the account it was opened for
 * ═════════════════════════════════════════════════════════════════════════
 *
 * Requests are authenticated by the browser's cookies, which every tab shares.
 * If someone signs out and signs in as a different person in another tab, an
 * older tab (or the offline outbox replaying queued sets) would otherwise act
 * as the second person.
 *
 * So the client sends the id it expects in this header — the outbox for
 * queued sets, apiFetch (lib/api/api-fetch.ts) for every other app request —
 * and the proxy answers 401 to any /api request whose header doesn't match
 * the session (proxy.ts). Routes built on guardRequest check it again. The
 * outbox treats that 401 exactly like being logged out: park the set and ask
 * to sign in; apiFetch reloads the tab.
 *
 * NOT an authorization mechanism — the cookie session still decides what a
 * request may do. This only stops data from being written to the wrong account
 * by the app itself. Requests without the header are unaffected.
 */

export const EXPECTED_USER_HEADER = "x-fitlog-expected-user";

/** Set on the proxy's refusal, so the tab knows to reload (lib/api/api-fetch). */
export const ACCOUNT_CHANGED_HEADER = "x-fitlog-account-changed";

/** True when the request names an expected user that isn't the signed-in one. */
export function isExpectedUserMismatch(
  headers: Headers,
  authenticatedUserId: string
): boolean {
  const expected = headers.get(EXPECTED_USER_HEADER);
  return expected !== null && expected !== authenticatedUserId;
}
