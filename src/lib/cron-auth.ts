import { NextRequest } from "next/server";

/**
 * Verify that an incoming cron request carries the correct secret.
 * Expected header: `Authorization: Bearer <CRON_SECRET>`
 */
export function verifyCronSecret(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return false;

  const token = authHeader.replace("Bearer ", "");
  return token === process.env.CRON_SECRET;
}
