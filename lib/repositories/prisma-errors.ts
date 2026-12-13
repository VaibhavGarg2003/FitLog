/** Recognising database errors the app handles on purpose. */

import { Prisma } from "@prisma/client";

/** A unique constraint or primary key refused the row (Prisma P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
