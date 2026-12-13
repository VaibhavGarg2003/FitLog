"use client";

/**
 * One id per user ACTION, reused when the same action is retried
 * ═══════════════════════════════════════════════════════════════
 *
 * If a save's response is lost (bad signal, phone sleeps), the user taps
 * again. The server can only tell "retry" from "log it a second time" if the
 * retry carries the same id (launch audit N8). So:
 *
 *   idFor(payload)  → the same id for the same payload until it succeeds;
 *                     a different payload (edited text, other food) gets a new one
 *   succeeded()     → the action is done; an identical payload after this is a
 *                     NEW action (e.g. logging a second egg on purpose)
 */

import { useCallback, useRef } from "react";

export function useOperationId() {
  const pending = useRef<{ key: string; id: string } | null>(null);

  const idFor = useCallback((payload: unknown): string => {
    const key = JSON.stringify(payload);
    if (pending.current?.key !== key) {
      pending.current = { key, id: crypto.randomUUID() };
    }
    return pending.current.id;
  }, []);

  const succeeded = useCallback(() => {
    pending.current = null;
  }, []);

  return { idFor, succeeded };
}
