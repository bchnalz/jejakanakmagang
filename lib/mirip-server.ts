import "server-only";
import { all, cari, type Kegiatan } from "./db";
import { instalasiOf } from "./absensi/store";
import { cariMirip, type TandaMirip } from "./mirip";
import { addDays } from "./week";

/** Copies are looked for among other interns' activities this many days around the date. */
export const JENDELA_HARI = 14;

/** Activities of OTHER interns of the same installation between two dates. */
async function kegiatanLain(userId: string, dari: string, sampai: string): Promise<{ lain: Kegiatan[]; nama: Map<string, string> }> {
  const [users, rows] = await Promise.all([all("users"), cari("kegiatan", { tanggal: { dari, sampai } })]);
  const pemilik = users.find((u) => u.id === userId);
  const ins = pemilik ? instalasiOf(pemilik) : "";
  const teman = new Map(users.filter((u) => u.id !== userId && u.peran === "magang" && instalasiOf(u) === ins).map((u) => [u.id, u.nama]));
  return { lain: rows.filter((k) => teman.has(k.user_id)), nama: teman };
}

/** For the form: is this description a copy of another intern's? (No names: the intern only learns that it is.) */
export async function cekMirip(userId: string, tanggal: string, uraian: string, kecualiId?: string) {
  const { lain } = await kegiatanLain(userId, addDays(tanggal, -JENDELA_HARI), addDays(tanggal, JENDELA_HARI));
  const hit = cariMirip(uraian, lain.filter((k) => k.id !== kecualiId));
  return hit ? { mirip: true as const, persen: Math.round(hit.skor * 100) } : { mirip: false as const };
}

/**
 * For mentors (Pantau): each of `items` that matches another intern's activity, with
 * that intern's name and who wrote first. Copying works both ways, so both get the mark.
 */
export async function tandaMirip(userId: string, items: Kegiatan[]): Promise<Record<string, TandaMirip>> {
  if (!items.length) return {};
  const tgl = items.map((k) => k.tanggal).sort();
  const { lain, nama } = await kegiatanLain(userId, addDays(tgl[0], -JENDELA_HARI), addDays(tgl[tgl.length - 1], JENDELA_HARI));
  const out: Record<string, TandaMirip> = {};
  for (const k of items) {
    // Either direction (k copied the other, or the other copied k): cariMirip checks both.
    const best = cariMirip(k.uraian, lain);
    if (best) {
      out[k.id] = {
        nama: nama.get(best.item.user_id) ?? "anak magang lain",
        tanggal: best.item.tanggal,
        persen: Math.round(best.skor * 100),
        lebihDulu: (k.dibuat_pada || "") <= (best.item.dibuat_pada || "") ? "dia" : "teman",
      };
    }
  }
  return out;
}
