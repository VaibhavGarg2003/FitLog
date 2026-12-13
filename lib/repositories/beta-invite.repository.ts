/**
 * Beta Invites — data access for the invite-only signup list.
 * Emails are normalised (trimmed, lower-case) on the way in and on lookup;
 * the table's CHECK constraint refuses anything else.
 */

import { prisma } from "@/lib/supabase/prisma";

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

export async function isEmailInvited(email: string): Promise<boolean> {
  const row = await prisma.betaInvite.findUnique({
    where: { email: normaliseEmail(email) },
    select: { email: true },
  });
  return row !== null;
}

export async function listBetaInvites() {
  return prisma.betaInvite.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
}

/** Add (or keep) an invite. Re-inviting an address only updates its note. */
export async function addBetaInvite(email: string, invitedBy: string, note?: string) {
  const normalised = normaliseEmail(email);
  return prisma.betaInvite.upsert({
    where: { email: normalised },
    create: { email: normalised, invitedBy, note: note || null },
    update: { note: note || null },
  });
}

/** Remove an invite. People who already joined keep their accounts. */
export async function removeBetaInvite(email: string): Promise<boolean> {
  const { count } = await prisma.betaInvite.deleteMany({
    where: { email: normaliseEmail(email) },
  });
  return count === 1;
}
