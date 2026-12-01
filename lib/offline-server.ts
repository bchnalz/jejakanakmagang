import "server-only";
import { HttpError } from "./auth";
import type { User } from "./db";

// Helpers for entries sent from the offline queue (components/OfflineSync.tsx).
// They only add checks; the usual login, role and field validation still run.

/** Client-made ids: the same id sent twice means "the same entry", never a copy. */
export function idKlien(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  const s = String(v);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(s)) throw new HttpError(400, "ID tidak valid");
  return s;
}

/**
 * An entry queued on a shared phone must not be sent under someone else's
 * account. The queue sends the owner's id; a different session is refused.
 */
export function cekPemilik(req: Request, user: User) {
  const p = req.headers.get("x-jam-pemilik");
  if (p && p !== user.id) throw new HttpError(409, "Kegiatan ini dicatat dengan akun lain di HP ini");
}
