"use client";

/** Put a report on legal hold, or release it (PATCH /api/admin/reports/:id). */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api/api-fetch";

export function LegalHoldButton({ reportId, held }: { reportId: string; held: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const res = await apiFetch(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ legalHold: !held }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      title="A held report is never deleted automatically"
      className="text-xs font-medium text-accent hover:underline disabled:opacity-50"
    >
      {held ? "Release legal hold" : "Put on legal hold"}
    </button>
  );
}
