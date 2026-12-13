/** Recognising database errors the app handles on purpose. */

import { Prisma } from "@prisma/client";

/** A unique constraint or primary key refused the row (Prisma P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** The Postgres error code behind a Prisma raw-query failure, if any. */
function postgresCode(error: unknown): string | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return undefined;
  const meta = error.meta as
    | { driverAdapterError?: { cause?: { code?: string; originalCode?: string } } }
    | undefined;
  const cause = meta?.driverAdapterError?.cause;
  return cause?.originalCode ?? cause?.code;
}

/** A statement gave up waiting for a lock (SET LOCAL lock_timeout; SQLSTATE 55P03). */
export function isLockTimeout(error: unknown): boolean {
  return postgresCode(error) === "55P03";
}

/**
 * A Prisma interactive transaction could not start in time, or ran out of
 * time (P2028) — e.g. every pooled connection was busy for a moment.
 */
export function isTransactionTimeout(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2028";
}
