import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyNewPassword } from "./apply-new-password";

function client(error: unknown = null) {
  const updateUser = vi.fn().mockResolvedValue({ error });
  const signOut = vi.fn().mockResolvedValue({ error: null });
  return { supabase: { auth: { updateUser, signOut } } as unknown as SupabaseClient, updateUser, signOut };
}

describe("applyNewPassword", () => {
  it("sends the current password to Supabase too, so Supabase can enforce it", async () => {
    const { supabase, updateUser, signOut } = client();
    expect(await applyNewPassword(supabase, "new passphrase", "old one")).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledWith({ password: "new passphrase", current_password: "old one" });
    expect(signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("sends only the new password for a first password or a reset", async () => {
    const { supabase, updateUser } = client();
    await applyNewPassword(supabase, "new passphrase");
    expect(updateUser).toHaveBeenCalledWith({ password: "new passphrase" });
  });

  it("explains Supabase's refusals in plain words", async () => {
    const same = client({ code: "same_password" });
    expect(await applyNewPassword(same.supabase, "x")).toMatchObject({ ok: false, status: 400 });
    const wrong = client({ code: "invalid_credentials" });
    expect(await applyNewPassword(wrong.supabase, "x", "bad")).toMatchObject({
      ok: false,
      status: 403,
      error: "Current password is incorrect.",
    });
  });
});
