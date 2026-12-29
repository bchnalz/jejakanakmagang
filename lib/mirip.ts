// Spots activity descriptions copied from another intern's report.
// Pure functions (no I/O), shared by the API, the Pantau page and the tests.

/** Descriptions shorter than this (in words) are not checked: "Rapat pagi" is the same for everyone. */
export const MIN_KATA = 8;
/** Share of a description's 3-word pieces also found in another one, from which it counts as copied. */
export const AMBANG_MIRIP = 0.6;

/** Lower case, letters and digits only, single spaces. */
export function normalUraian(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

function potongan(kata: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + 3 <= kata.length; i++) out.add(kata.slice(i, i + 3).join(" "));
  return out;
}

/**
 * How much of `a` is found in `b` (0 to 1): the share of a's 3-word pieces that b
 * also has. Reordered sentences or a few changed words still score high; a short
 * or ordinary description scores 0.
 */
export function skorMirip(a: string, b: string): number {
  const ka = normalUraian(a);
  const kb = normalUraian(b);
  if (ka.length < MIN_KATA || kb.length < MIN_KATA) return 0;
  const pa = potongan(ka);
  const pb = potongan(kb);
  let sama = 0;
  for (const p of pa) if (pb.has(p)) sama++;
  return sama / pa.size;
}

/**
 * The most similar entry in `lain` at or above the threshold, else null. Both ways:
 * mostly copied from it, or containing it whole (a friend's text plus a sentence).
 */
export function cariMirip<T extends { uraian: string }>(uraian: string, lain: T[]): { item: T; skor: number } | null {
  let best: { item: T; skor: number } | null = null;
  for (const item of lain) {
    const skor = Math.max(skorMirip(uraian, item.uraian), skorMirip(item.uraian, uraian));
    if (skor >= AMBANG_MIRIP && (!best || skor > best.skor)) best = { item, skor };
  }
  return best;
}

/** Mentor-only mark on an activity: whose report it matches, and who wrote first. */
export type TandaMirip = { nama: string; tanggal: string; persen: number; lebihDulu: "dia" | "teman" };
