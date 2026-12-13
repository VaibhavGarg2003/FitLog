"use client";

/** Add and remove beta invites (POST / DELETE /api/admin/invites). */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api/api-fetch";

type Invite = { email: string; note: string | null };

export function InviteManager({ invites }: { invites: Invite[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function send(method: "POST" | "DELETE", payload: object) {
    setBusy(true);
    setMessage("");
    try {
      const res = await apiFetch("/api/admin/invites", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setMessage(data.error ?? "Could not save.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setMessage("Could not save. Check your connection.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await send("POST", { email, note: note || undefined })) {
      setEmail("");
      setNote("");
      setMessage("Invited. They can now sign up with that address.");
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="flex flex-col sm:flex-row gap-2">
        <label htmlFor="invite-email" className="sr-only">
          Email to invite
        </label>
        <input
          id="invite-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="friend@example.com"
          required
          className="flex-1 p-2.5 bg-background border border-border rounded-lg text-sm focus:border-primary focus:outline-none"
        />
        <label htmlFor="invite-note" className="sr-only">
          Note (optional)
        </label>
        <input
          id="invite-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          maxLength={200}
          className="sm:w-48 p-2.5 bg-background border border-border rounded-lg text-sm focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="py-2.5 px-4 rounded-lg text-sm font-semibold bg-primary text-background hover:bg-primary-hover disabled:opacity-50"
        >
          Invite
        </button>
      </form>
      {message && (
        <p role="status" className="text-sm text-text-secondary">
          {message}
        </p>
      )}
      <ul className="divide-y divide-border">
        {invites.map((invite) => (
          <li key={invite.email} className="flex items-center justify-between py-2 text-sm">
            <span>
              {invite.email}
              {invite.note && <span className="text-text-muted"> · {invite.note}</span>}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => send("DELETE", { email: invite.email })}
              className="text-xs text-danger hover:underline disabled:opacity-50"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
