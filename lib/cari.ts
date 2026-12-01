// Full-text search for the Perpustakaan. Runs on the server over cached rows
// (no extra Sheets calls). Shared with the browser for highlighting.

/** Lowercase, without accents, so "kafe" finds "Kafé" and "CAFE" finds "cafe". */
export function normal(s: string) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("id-ID");
}

/**
 * Splits a query into terms. "Quoted words" stay together as one phrase.
 * A term that starts with "-" excludes works that contain it.
 */
export function pecahKueri(q: string): { cari: string[]; kecuali: string[] } {
  const cari: string[] = [];
  const kecuali: string[] = [];
  const re = /(-?)"([^"]+)"|(-?)(\S+)/g;
  for (const m of normal(q.slice(0, 200)).matchAll(re)) {
    const neg = (m[1] || m[3]) === "-";
    const t = (m[2] ?? m[4] ?? "").trim();
    if (!t || t === "-") continue;
    (neg ? kecuali : cari).push(t);
  }
  return { cari: [...new Set(cari)].slice(0, 10), kecuali: [...new Set(kecuali)].slice(0, 5) };
}

export type Bidang = { teks: string; bobot: number };

/**
 * Score of a document for a query: 0 = no match. Every term must appear in at
 * least one field (AND). A match in the title counts more than one in the body,
 * and a match at the start of a word more than one inside it.
 */
export function skor(bidang: Bidang[], q: { cari: string[]; kecuali: string[] }): number {
  const teks = bidang.map((b) => ({ t: normal(b.teks), w: b.bobot }));
  if (q.kecuali.some((x) => teks.some((b) => b.t.includes(x)))) return 0;
  let total = 0;
  for (const term of q.cari) {
    let best = 0;
    for (const b of teks) {
      const i = b.t.indexOf(term);
      if (i < 0) continue;
      const awalKata = i === 0 || /[^\p{L}\p{N}]/u.test(b.t[i - 1]);
      const s = b.w * (awalKata ? 2 : 1) + Math.min(3, b.t.split(term).length - 1) * 0.1;
      best = Math.max(best, s);
    }
    if (!best) return 0;
    total += best;
  }
  return q.cari.length ? total : 1;
}

export type Potongan = { t: string; kena: boolean }[];

/**
 * A short excerpt of `teks` around the first match, split into plain and
 * highlighted parts (rendered as React text, never as HTML).
 */
export function cuplikan(teks: string, terms: string[], panjang = 160): Potongan | null {
  if (!terms.length || !teks) return null;
  const n = normal(teks);
  // NFKD can change length for accented letters; only use offsets when lengths line up.
  if (n.length !== teks.length) return null;
  let first = -1;
  for (const t of terms) {
    const i = n.indexOf(t);
    if (i >= 0 && (first < 0 || i < first)) first = i;
  }
  if (first < 0) return null;
  const start = Math.max(0, first - Math.floor(panjang / 3));
  const end = Math.min(teks.length, start + panjang);
  const potong = teks.slice(start, end).replace(/\s+/g, " ");
  const np = normal(potong);
  const tanda = new Array(potong.length).fill(false);
  for (const t of terms) {
    for (let i = np.indexOf(t); i >= 0; i = np.indexOf(t, i + t.length)) tanda.fill(true, i, i + t.length);
  }
  const out: Potongan = [];
  for (let i = 0; i < potong.length; i++) {
    const last = out[out.length - 1];
    if (last && last.kena === tanda[i]) last.t += potong[i];
    else out.push({ t: potong[i], kena: tanda[i] });
  }
  if (start > 0) out.unshift({ t: "…", kena: false });
  if (end < teks.length) out.push({ t: "…", kena: false });
  return out;
}

export const URUTAN = [
  { id: "cocok", label: "Paling cocok" },
  { id: "baru", label: "Terbaru" },
  { id: "lama", label: "Terlama" },
  { id: "judul", label: "Judul A–Z" },
] as const;
