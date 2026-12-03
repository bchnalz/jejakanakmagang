import "server-only";
import { TABLES, type Table, type Row } from "./tabel";
import { lupakanCache, sheetsLangsung } from "./db";
import { aturMode, kueri, lupakanTulisBalik, paksaSheets, semuaStatus, simpanLaporan, transaksi, type Mode } from "./pg";
import { keDb, kunciApp, q, sqlHapusSelain, sqlSemua, sqlTambah } from "./pg-sql";

/**
 * Moving JAM data from Google Sheets to Postgres (Neon). Driven from Admin › Migrasi.
 *
 * - Copying never changes the sheet. It makes the Neon table equal to the tab:
 *   rows are upserted by id and rows no longer in the tab are removed, so it can
 *   run any number of times with the same result.
 * - Moving: tables go to "kunci" (writes paused), wait for in-flight writes, copy,
 *   check the counts, then switch to "neon" with every write mirrored to Sheets.
 *   If any check fails, everything goes back to "sheets" and nothing is lost.
 * - Rolling back writes Neon's data over the tabs, then switches back to "sheets".
 */

export const URUTAN: Table[] = [
  "pengaturan", "stiker", "notif", "chat", "karya", "karya_gambar", "catatan", "kegiatan", "foto", "users",
];

export type Masalah = { baris: number; kolom: string; nilai: string; alasan: string };
export type Laporan = {
  tabel: Table;
  pada: string;
  sheets: number; // non-empty rows in the tab
  disalin: number; // rows written to Neon
  neon: number; // rows in Neon after the copy
  dilewati: Masalah[]; // rows not copied (value doesn't fit, or no id)
  dikosongkan: Masalah[]; // copied with this one value left empty (only with paksa)
  duplikat: string[]; // ids that appear more than once (first one kept, like the app reads it)
  cocok: boolean;
};

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Longer than the per-instance caches (3–4 s) plus a slow Sheets write. */
const JEDA_KUNCI_MS = 8000;

function potong<T>(rows: T[], ukuran: (r: T) => number, maksByte = 1_500_000, maksBaris = 300): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let byte = 0;
  for (const r of rows) {
    const b = ukuran(r);
    if (cur.length && (byte + b > maksByte || cur.length >= maksBaris)) {
      out.push(cur);
      cur = [];
      byte = 0;
    }
    cur.push(r);
    byte += b;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Makes one Neon table equal to its sheet tab. `paksa` copies rows with an unfit value, leaving that value empty. */
export async function salinTabel(t: Table, paksa = false): Promise<Laporan> {
  const cols = TABLES[t] as readonly string[];
  const k = kunciApp(t);
  const sumber = await sheetsLangsung.baca(t);
  const dilewati: Masalah[] = [];
  const dikosongkan: Masalah[] = [];
  const duplikat: string[] = [];
  const terlihat = new Map<string, (string | null)[]>();

  for (const { baris, row } of sumber) {
    const r = row as Record<string, string>;
    const kunci = String(r[k] ?? "").trim();
    if (!kunci) {
      dilewati.push({ baris, kolom: k, nilai: "", alasan: "tanpa id" });
      continue;
    }
    const vals: (string | null)[] = [];
    const salah: Masalah[] = [];
    for (const c of cols) {
      const v = keDb(t, c, c === k ? kunci : r[c]);
      if (v.ok) vals.push(v.nilai);
      else {
        salah.push({ baris, kolom: c, nilai: String(r[c]).slice(0, 60), alasan: v.alasan });
        vals.push(null);
      }
    }
    if (salah.length && !paksa) {
      dilewati.push(...salah);
      continue;
    }
    dikosongkan.push(...salah);
    if (terlihat.has(kunci)) {
      duplikat.push(kunci);
      // Settings: the app uses the last row of a key; other tables: the first.
      if (t === "pengaturan") terlihat.set(kunci, vals);
      continue;
    }
    terlihat.set(kunci, vals);
  }

  const rows = [...terlihat.values()];
  const stmts = potong(rows, (v) => v.reduce((n, x) => n + (x?.length ?? 0) + 8, 0)).map((chunk) => sqlTambah(t, chunk, true));
  // Rows skipped because of a bad value must not be deleted from Neon by this copy either.
  const simpan = [...terlihat.keys(), ...dilewati.map((m) => {
    const s = sumber.find((x) => x.baris === m.baris);
    return s ? String((s.row as Record<string, string>)[k] ?? "").trim() : "";
  }).filter(Boolean)];
  await transaksi([...stmts, sqlHapusSelain(t, simpan)]);

  const [{ n }] = await kueri<{ n: string }>(`select count(*)::text as n from ${q(t)}`);
  const lap: Laporan = {
    tabel: t,
    pada: new Date().toISOString(),
    sheets: sumber.length,
    disalin: rows.length,
    neon: Number(n),
    dilewati,
    dikosongkan,
    duplikat: [...new Set(duplikat)],
    cocok: Number(n) === rows.length && dilewati.length === 0,
  };
  await simpanLaporan(t, lap);
  lupakanCache(t);
  return lap;
}

/** Rows that point at something that no longer exists. Informational only. */
export async function barisYatim(): Promise<{ apa: string; jumlah: number }[]> {
  const cek: [string, string][] = [
    ["foto tanpa kegiatan", `select count(*)::int as n from foto f where not exists (select 1 from kegiatan k where k.id = f.kegiatan_id)`],
    ["kegiatan tanpa pengguna", `select count(*)::int as n from kegiatan k where not exists (select 1 from users u where u.id = k.user_id)`],
    ["gambar karya tanpa karya", `select count(*)::int as n from karya_gambar g where not exists (select 1 from karya k where k.id = g.karya_id)`],
    ["catatan tanpa anak magang", `select count(*)::int as n from catatan c where not exists (select 1 from users u where u.id = c.magang_id)`],
  ];
  const out: { apa: string; jumlah: number }[] = [];
  for (const [apa, sql] of cek) {
    const [r] = await kueri<{ n: number }>(sql);
    if (r?.n) out.push({ apa, jumlah: Number(r.n) });
  }
  return out;
}

async function modeSemua(): Promise<Record<Table, Mode>> {
  // With JAM_DB=sheets the app runs on Sheets whatever the table says, so Sheets is the source.
  if (paksaSheets()) return Object.fromEntries(URUTAN.map((t) => [t, "sheets"])) as Record<Table, Mode>;
  return Object.fromEntries((await semuaStatus()).map((s) => [s.tabel, s.mode])) as Record<Table, Mode>;
}

/** Copy everything while the app still runs on Sheets: a rehearsal, safe at any time. */
export async function uji(): Promise<{ laporan: Laporan[]; yatim: { apa: string; jumlah: number }[] }> {
  const mode = await modeSemua();
  const dipakai = URUTAN.filter((t) => mode[t] === "neon");
  if (dipakai.length) throw new Error(`Tabel ${dipakai.join(", ")} sudah memakai Neon; salin dari Sheets akan menimpa data terbaru.`);
  const laporan: Laporan[] = [];
  for (const t of URUTAN) laporan.push(await salinTabel(t));
  return { laporan, yatim: await barisYatim() };
}

export type HasilPindah = { ok: boolean; pesan: string; laporan: Laporan[]; yatim: { apa: string; jumlah: number }[] };

/** Moves every table still on Sheets to Neon in one go (about a minute of paused writes). */
export async function pindahSemua(oleh: string, paksa = false): Promise<HasilPindah> {
  const mode = await modeSemua();
  const tabel = URUTAN.filter((t) => mode[t] !== "neon");
  if (!tabel.length) return { ok: true, pesan: "Semua tabel sudah memakai Neon.", laporan: [], yatim: [] };
  await aturMode(tabel, "kunci", oleh);
  const laporan: Laporan[] = [];
  try {
    await tunggu(JEDA_KUNCI_MS);
    for (const t of tabel) laporan.push(await salinTabel(t, paksa));
    const gagal = laporan.filter((l) => !(l.neon === l.disalin && (paksa || l.dilewati.length === 0)));
    if (gagal.length) {
      await aturMode(tabel, "sheets", oleh);
      return {
        ok: false,
        pesan: `Dibatalkan, aplikasi tetap memakai Sheets. Periksa: ${gagal.map((l) => l.tabel).join(", ")}.`,
        laporan,
        yatim: await barisYatim(),
      };
    }
    await aturMode(tabel, "neon", oleh, true);
    lupakanTulisBalik();
    tabel.forEach(lupakanCache);
    return { ok: true, pesan: `Selesai: ${tabel.length} tabel sekarang memakai Neon. Sheets tetap diisi sebagai cadangan.`, laporan, yatim: await barisYatim() };
  } catch (e) {
    await aturMode(tabel, "sheets", oleh).catch(() => undefined);
    throw e;
  }
}

/** Writes Neon's rows over the sheet tabs (for tables on Neon). */
export async function samakanSheets(): Promise<{ tabel: Table; baris: number }[]> {
  if (paksaSheets()) throw new Error("JAM_DB=sheets aktif: Sheets sedang dipakai langsung, jadi tidak ditimpa.");
  const mode = await modeSemua();
  const out: { tabel: Table; baris: number }[] = [];
  for (const t of URUTAN.filter((x) => mode[x] === "neon")) {
    const rows = await kueri<Row<typeof t>>(sqlSemua(t));
    await sheetsLangsung.tulisUlang(t, rows);
    out.push({ tabel: t, baris: rows.length });
  }
  return out;
}

/** Back to Google Sheets: pause writes, write Neon's data into the tabs, switch. */
export async function kembaliSemua(oleh: string): Promise<{ tabel: Table; baris: number }[]> {
  const mode = await modeSemua();
  const tabel = URUTAN.filter((t) => mode[t] !== "sheets");
  if (!tabel.length) return [];
  await aturMode(tabel, "kunci", oleh);
  try {
    await tunggu(JEDA_KUNCI_MS);
    const out: { tabel: Table; baris: number }[] = [];
    for (const t of tabel) {
      const rows = await kueri<Row<typeof t>>(sqlSemua(t));
      await sheetsLangsung.tulisUlang(t, rows);
      out.push({ tabel: t, baris: rows.length });
    }
    await aturMode(tabel, "sheets", oleh);
    tabel.forEach(lupakanCache);
    return out;
  } catch (e) {
    // Sheets may be half written: stay on Neon (its data is complete) and report.
    await aturMode(tabel, "neon", oleh).catch(() => undefined);
    throw e;
  }
}

export async function aturTulisBalik(nyala: boolean, oleh: string) {
  const status = await semuaStatus();
  const neon = status.filter((s) => s.mode === "neon").map((s) => s.tabel);
  if (neon.length) await aturMode(neon, "neon", oleh, nyala);
  lupakanTulisBalik();
}
