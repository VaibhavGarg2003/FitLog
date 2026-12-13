"use client";

/** "Mark reviewed" with a short note of what was done (PATCH /api/admin/reports/:id). */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api/api-fetch";

export function ReportReviewForm({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [resolution, setResolution] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolution }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not save.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not save. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const inputId = `resolution-${reportId}`;
  return (
    <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2 pt-1">
      <label htmlFor={inputId} className="sr-only">
        What was done
      </label>
      <input
        id={inputId}
        value={resolution}
        onChange={(e) => setResolution(e.target.value)}
        placeholder="What was done (e.g. warned the sender)"
        maxLength={500}
        required
        className="flex-1 p-2.5 bg-background border border-border rounded-lg text-sm focus:border-primary focus:outline-none"
      />
      <button
        type="submit"
        disabled={busy}
        className="py-2.5 px-4 rounded-lg text-sm font-semibold bg-primary text-background hover:bg-primary-hover disabled:opacity-50"
      >
        {busy ? "Saving..." : "Mark reviewed"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
