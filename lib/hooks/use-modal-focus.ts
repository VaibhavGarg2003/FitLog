"use client";

/**
 * Keyboard + screen-reader behaviour every modal dialog needs
 * ═══════════════════════════════════════════════════════════
 *
 * Without these a keyboard user tabs "behind" the dialog into the page they
 * cannot see, and a screen-reader user is not told the dialog opened
 * (launch audit N12). On open, focus moves into the dialog; Tab and
 * Shift+Tab wrap inside it; Escape closes it; on close, focus returns to
 * whatever opened it.
 *
 * Usage: const ref = useModalFocus<HTMLDivElement>(onClose); <div ref={ref} role="dialog" …>
 */

import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useModalFocus<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null);
  // Latest onClose without re-running the effect when the parent re-renders.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;

    const focusables = () => Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    (focusables()[0] ?? dialog).focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    dialog.addEventListener("keydown", onKeyDown);
    return () => {
      dialog.removeEventListener("keydown", onKeyDown);
      opener?.focus?.();
    };
  }, []);

  return ref;
}
