import "server-only";
import { neon, neonConfig, type NeonQueryFunction } from "@neondatabase/serverless";
import { unstable_cache, revalidateTag } from "next/cache";
import { TABLES, type Table } from "./tabel";
import { skemaJam } from "./pg-sql";

/**
 * The JAM tables in Postgres (Neon), next to the attendance tables.
 * Same DATABASE_URL as lib/absensi/store.ts. Tables are created on first use.
 *
 * Each table has a mode in `jam_migrasi`:
 *   sheets  read and write Google Sheets (as before the move)
 *   kunci   reads work, writes are refused for a moment while data is copied
 *   neon    read and write Postgres; with tulis_balik, writes are also copied to Sheets
 * JAM_DB=sheets in Vercel forces Sheets for every table (emergency switch).
 */

export type Mode = "sheets" | "kunci" | "neon";
export type StatusTabel = { tabel: Table; mode: Mode; tulis_balik: boolean; laporan: unknown; diubah_oleh: string; diubah_pada: string | null };

export const dbUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
export const paksaSheets = () => (process.env.JAM_DB ?? "").toLowerCase() === "sheets";

// Local testing only: point the driver at a stand-in for Neon's HTTP endpoint.
if (process.env.JAM_NEON_HTTP && !process.env.VERCEL) neonConfig.fetchEndpoint = () => process.env.JAM_NEON_HTTP!;

let client: NeonQueryFunction<false, false> | null = null;
let skemaSiap: Promise<void> | null = null;

function sql(): NeonQueryFunction<false, false> {
  const url = dbUrl();
  if (!url) throw new Error("DATABASE_URL belum diisi di Vercel");
  client ??= neon(url);
  return client;
}

/** Creates the JAM tables once per server instance (one cheap check when they exist). */
export function pastikanSkemaJam(): Promise<void> {
  if (!skemaSiap) {
    skemaSiap = (async () => {
      const s = sql();
      const [r] = await s.query("select to_regclass('public.jam_migrasi') is not null as ada");
      if ((r as { ada: boolean }).ada) return;
      for (const t of skemaJam()) await s.query(t);
    })().catch((e) => {
      skemaSiap = null;
      throw e;
    });
  }
  return skemaSiap;
}

/** One parameterised query; rows as plain objects. */
export async function kueri<T = Record<string, string>>(text: string, params: unknown[] = []): Promise<T[]> {
  await pastikanSkemaJam();
  return (await sql().query(text, params)) as T[];
}

/** Several statements in one transaction (all or nothing). */
export async function transaksi(stmts: { text: string; params: unknown[] }[]): Promise<void> {
  if (!stmts.length) return;
  await pastikanSkemaJam();
  const s = sql();
  await s.transaction(stmts.map((x) => s.query(x.text, x.params)));
}

// ---------- Modes ----------

const TAG_MODE = "jam-migrasi";
let memMode: { at: number; map: Record<string, Mode> } | null = null;
const MEM_MODE_MS = 3000;

async function bacaModeDb(): Promise<Record<string, Mode>> {
  const rows = await kueri<{ tabel: string; mode: Mode }>("select tabel, mode from jam_migrasi");
  return Object.fromEntries(rows.map((r) => [r.tabel, r.mode]));
}

/** Shared by all instances; every mode change invalidates it at once. */
const modeBersama = () =>
  unstable_cache(bacaModeDb, ["jam-migrasi-mode"], { tags: [TAG_MODE], revalidate: 300 })();

/** Which store a table uses now. Without DATABASE_URL everything stays in Sheets. */
export async function modeTabel(t: Table): Promise<Mode> {
  if (paksaSheets() || !dbUrl()) return "sheets";
  if (!memMode || Date.now() - memMode.at > MEM_MODE_MS) {
    try {
      memMode = { at: Date.now(), map: await modeBersama() };
    } catch (e) {
      // Keep the last known modes on a short hiccup; without any, fail loudly
      // rather than read or write the wrong store.
      if (!memMode) throw e;
    }
  }
  return memMode.map[t] ?? "sheets";
}

export async function semuaStatus(): Promise<StatusTabel[]> {
  const rows = await kueri<StatusTabel>(
    "select tabel, mode, tulis_balik, laporan, diubah_oleh, diubah_pada from jam_migrasi",
  );
  const by = new Map(rows.map((r) => [r.tabel, r]));
  return (Object.keys(TABLES) as Table[]).map(
    (t): StatusTabel =>
      by.get(t) ?? { tabel: t, mode: "sheets", tulis_balik: false, laporan: null, diubah_oleh: "", diubah_pada: null },
  ).map((r) => ({ ...r, diubah_pada: r.diubah_pada ? new Date(r.diubah_pada).toISOString() : null }));
}

export async function aturMode(tabel: Table[], mode: Mode, oleh: string, tulisBalik?: boolean) {
  await transaksi(
    tabel.map((t) => ({
      text: `insert into jam_migrasi (tabel, mode, tulis_balik, diubah_oleh, diubah_pada)
             values ($1, $2, coalesce($3::boolean, false), $4, now())
             on conflict (tabel) do update set mode = excluded.mode,
               tulis_balik = coalesce($3::boolean, jam_migrasi.tulis_balik),
               diubah_oleh = excluded.diubah_oleh, diubah_pada = now()`,
      params: [t, mode, tulisBalik ?? null, oleh],
    })),
  );
  memMode = null;
  try {
    revalidateTag(TAG_MODE);
  } catch {
    // outside a request
  }
}

export async function simpanLaporan(t: Table, laporan: unknown) {
  await kueri(
    `insert into jam_migrasi (tabel, laporan) values ($1, $2::jsonb)
     on conflict (tabel) do update set laporan = excluded.laporan`,
    [t, JSON.stringify(laporan)],
  );
}

let memTulisBalik: { at: number; map: Record<string, boolean> } | null = null;

/** Whether writes to a table in Neon are also copied to Sheets (kept as a backup). */
export async function tulisBalik(t: Table): Promise<boolean> {
  if (!memTulisBalik || Date.now() - memTulisBalik.at > 30_000) {
    const rows = await kueri<{ tabel: string; tulis_balik: boolean }>("select tabel, tulis_balik from jam_migrasi");
    memTulisBalik = { at: Date.now(), map: Object.fromEntries(rows.map((r) => [r.tabel, r.tulis_balik])) };
  }
  return !!memTulisBalik.map[t];
}

export function lupakanTulisBalik() {
  memTulisBalik = null;
}
