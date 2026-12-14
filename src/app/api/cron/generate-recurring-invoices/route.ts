import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runDueRecurringBilling } from "@/lib/recurringBilling";

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Reads the shared secret from either header we accept:
 *  - `x-cron-secret`, used by any manual/CI trigger we control.
 *  - `authorization: Bearer <secret>`, which is what Vercel Schedules sends
 *    to a `path` target when CRON_SECRET is set on the project.
 */
function providedSecret(req: NextRequest): string | null {
  const direct = req.headers.get("x-cron-secret");
  if (direct) return direct;

  const authorization = req.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) return authorization.slice("Bearer ".length);

  return null;
}

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const provided = providedSecret(req);

  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 500 });
  }
  if (!provided || !secretsMatch(provided, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runDueRecurringBilling();
  return NextResponse.json(result);
}
