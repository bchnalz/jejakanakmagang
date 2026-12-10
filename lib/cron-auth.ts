import "server-only";
import { timingSafeEqual } from "node:crypto";

/** True when the request carries "Authorization: Bearer $CRON_SECRET" (Vercel Cron and cron-job.org). */
export function cronSah(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
