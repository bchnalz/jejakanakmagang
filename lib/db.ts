import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { authReady, getSheets } from "./google";
import { env } from "./env";
import { DEMO, demoStore } from "./demo";
import { after } from "next/server";
import { HttpError } from "./http-error";
import { kueri, modeTabel, tulisBalik, type Mode } from "./pg";
import { cocok, keDb, sqlCari, sqlHapus, sqlSemua, sqlTambah, sqlUbah, sqlUbahBanyak, type Syarat } from "./pg-sql";

export { TABLES } from "./tabel";
export type { Table, Row, User, Kegiatan, Foto, Chat, Stiker, Notif, Karya, KaryaGambar, Catatan } from "./tabel";
import { TABLES, type Table, type Row } from "./tabel";

/**
 * Caching, so most page loads make no Sheets call at all:
 * 1. Per-instance memory (MEM_MS), for the several reads within one page load.
 * 2. The Next.js data cache, shared by all server instances. Each table has a tag
 *    that every write through this file invalidates, so the app's own changes
 *    show up at once. Edits made by hand in the spreadsheet show up within
 *    about SHARED_S seconds (served stale once, refreshed in the background).
 */
const MEM_MS = 4000;
const SHARED_S = 60;
const cache = new Map<Table, { at: number; rows: unknown[]; mode?: Mode }>();
let schemaPromise: Promise<Map<string, number>> | null = null;

// Writes run one at a time per server instance. Deleting a row shifts the rows below it,
// so a row number found by one request must not go stale because of another request.
let writeQueue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => undefined);
  return run;
}

const tag = (t: Table) => `sheet:${t}`;
const SCHEMA_KEY = Object.entries(TABLES).map(([t, c]) => `${t}:${c.length}`).join(",");

function invalidate(table: Table) {
  cache.delete(table);
  try {
    revalidateTag(tag(table));
  } catch {
    // Outside a request (e.g. scripts): memory cache is enough.
  }
}

function colLetter(n: number): string {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Creates missing tabs + header rows (checked about once a day). Returns tab name -> sheetId. */
export function ensureSchema(): Promise<Map<string, number>> {
  if (!schemaPromise) {
    schemaPromise = sharedSchema()
      .then((entries) => new Map(entries))
      .catch((e) => {
        schemaPromise = null;
        throw e;
      });
  }
  return schemaPromise;
}

/** The schema check runs about once a day across all instances (and again when TABLES changes). */
const sharedSchema = () =>
  unstable_cache(
    async (): Promise<[string, number][]> => [...(await createSchema()).entries()],
    ["sheet-schema", env.sheetId, SCHEMA_KEY],
    { revalidate: 24 * 60 * 60 },
  )();

async function createSchema(): Promise<Map<string, number>> {
  await authReady();
  const api = getSheets();
  const meta = await api.spreadsheets.get({
    spreadsheetId: env.sheetId,
    fields: "sheets.properties(sheetId,title)",
  });
  const ids = new Map<string, number>();
  for (const s of meta.data.sheets ?? []) {
    ids.set(s.properties!.title!, s.properties!.sheetId!);
  }
  const missing = (Object.keys(TABLES) as Table[]).filter((t) => !ids.has(t));
  if (missing.length) {
    const res = await api.spreadsheets.batchUpdate({
      spreadsheetId: env.sheetId,
      requestBody: {
        requests: missing.map((title) => ({
          addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
        })),
      },
    });
    for (const r of res.data.replies ?? []) {
      const p = r.addSheet?.properties;
      if (p?.title) ids.set(p.title, p.sheetId!);
    }
  }
  // Always make sure headers are present (also adds new columns to old tabs).
  await api.spreadsheets.values.batchUpdate({
    spreadsheetId: env.sheetId,
    requestBody: {
      valueInputOption: "RAW",
      data: (Object.keys(TABLES) as Table[]).map((t) => ({
        range: `${t}!A1:${colLetter(TABLES[t].length)}1`,
        values: [[...TABLES[t]]],
      })),
    },
  });
  return ids;
}

function toRow<T extends Table>(table: T, values: string[]): Row<T> {
  const row = {} as Record<string, string>;
  TABLES[table].forEach((c, i) => (row[c] = values[i] ?? ""));
  return row as Row<T>;
}

function toValues<T extends Table>(table: T, row: Partial<Row<T>>): string[] {
  return TABLES[table].map((c) => String((row as Record<string, string>)[c] ?? ""));
}

/** Reads a whole tab straight from Google Sheets (no cache). Blank rows are kept. */
async function readSheet<T extends Table>(table: T): Promise<Row<T>[]> {
  await ensureSchema();
  await authReady();
  const res = await getSheets().spreadsheets.values.get({
    spreadsheetId: env.sheetId,
    range: `${table}!A2:${colLetter(TABLES[table].length)}`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  return (res.data.values ?? []).map((v) => toRow(table, v.map((x) => String(x ?? ""))));
}

const nonEmpty = (r: Record<string, string>) => Object.values(r).some((x) => x !== "");

/** Cached read shared by all instances; keyed by spreadsheet so a new SHEET_ID starts clean. */
function sharedRead<T extends Table>(table: T): Promise<Row<T>[]> {
  return unstable_cache(
    async () => (await readSheet(table)).filter(nonEmpty),
    ["sheet-table", env.sheetId, table, SCHEMA_KEY],
    { tags: [tag(table)], revalidate: SHARED_S },
  )();
}



async function sheetInsert<T extends Table>(table: T, row: Partial<Row<T>>): Promise<Row<T>> {
  if (DEMO) {
    const r = toRow(table, toValues(table, row));
    demoStore()[table].push(r);
    return r;
  }
  await ensureSchema();
  await authReady();
  await serial(() => getSheets().spreadsheets.values.append({
    spreadsheetId: env.sheetId,
    range: `${table}!A1`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [toValues(table, row)] },
  }));
  invalidate(table);
  return toRow(table, toValues(table, row));
}

/** Locate a record's sheet row number (1-based) by its key column, reading fresh from Sheets. */
async function locate<T extends Table>(table: T, key: string, keyCol = "id"): Promise<{ n: number; row?: Row<T> }> {
  const rows = await readSheet(table);
  const idx = rows.findIndex((r) => (r as Record<string, string>)[keyCol] === key);
  return idx < 0 ? { n: -1 } : { n: idx + 2, row: rows[idx] };
}

async function sheetUpdate<T extends Table>(
  table: T,
  id: string,
  patch: Partial<Row<T>>,
  keyCol = "id",
): Promise<Row<T> | undefined> {
  if (DEMO) {
    const r = demoStore()[table].find((x) => x[keyCol] === id);
    if (r) Object.assign(r, patch);
    return r as Row<T> | undefined;
  }
  return serial(async () => {
    const { n, row: current } = await locate(table, id, keyCol);
    if (n < 0) return undefined;
    const next = { ...current, ...patch } as Row<T>;
    await getSheets().spreadsheets.values.update({
      spreadsheetId: env.sheetId,
      range: `${table}!A${n}:${colLetter(TABLES[table].length)}${n}`,
      valueInputOption: "RAW",
      requestBody: { values: [toValues(table, next)] },
    });
    invalidate(table);
    return next;
  });
}

/**
 * Applies the same patch to every row that matches, with one read and one write
 * (instead of one round trip per row). Returns how many rows changed.
 */
async function sheetUpdateWhere<T extends Table>(
  table: T,
  pred: (r: Row<T>) => boolean,
  patch: Partial<Row<T>>,
): Promise<number> {
  if (DEMO) {
    const rows = (demoStore()[table] as Row<T>[]).filter(pred);
    rows.forEach((r) => Object.assign(r, patch));
    return rows.length;
  }
  return serial(async () => {
    const rows = await readSheet(table);
    const data = rows.flatMap((r, i) =>
      nonEmpty(r) && pred(r)
        ? [{
            range: `${table}!A${i + 2}:${colLetter(TABLES[table].length)}${i + 2}`,
            values: [toValues(table, { ...r, ...patch } as Row<T>)],
          }]
        : [],
    );
    if (!data.length) return 0;
    await getSheets().spreadsheets.values.batchUpdate({
      spreadsheetId: env.sheetId,
      requestBody: { valueInputOption: "RAW", data },
    });
    invalidate(table);
    return data.length;
  });
}

async function sheetRemove<T extends Table>(table: T, id: string, keyCol = "id"): Promise<boolean> {
  if (DEMO) {
    const list = demoStore()[table];
    const i = list.findIndex((x) => x[keyCol] === id);
    if (i >= 0) list.splice(i, 1);
    return i >= 0;
  }
  const ids = await ensureSchema();
  return serial(async () => {
    const { n } = await locate(table, id, keyCol);
    if (n < 0) return false;
    await getSheets().spreadsheets.batchUpdate({
      spreadsheetId: env.sheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: { sheetId: ids.get(table)!, dimension: "ROWS", startIndex: n - 1, endIndex: n },
            },
          },
        ],
      },
    });
    invalidate(table);
    return true;
  });
}

// ---------- Which store: Google Sheets or Postgres (Neon) ----------
//
// The app calls all/find/insert/update/updateWhere/remove as before. Each table is
// read from and written to the store its mode says (lib/pg.ts, set in Admin › Migrasi).
// While a table is in "kunci" mode, writes are refused for a moment (the offline
// queue retries them by itself) so a final copy can't miss anything.

const modeOf = (t: Table): Promise<Mode> => (DEMO ? Promise.resolve("sheets") : modeTabel(t));

function tolakSaatPindah(t: Table): never {
  throw new HttpError(503, `Data ${t} sedang dipindah ke database baru. Coba lagi sebentar lagi.`);
}

/** After a write in Neon, copy it to Sheets too (backup), without making the user wait. */
function cerminKeSheets(t: Table, fn: () => Promise<unknown>) {
  const jalan = async () => {
    try {
      if (await tulisBalik(t)) await fn();
    } catch (e) {
      console.error(`[db] salin ke Sheets gagal (${t}); pakai "Samakan Sheets" di Admin › Migrasi`, e);
    }
  };
  try {
    after(jalan);
  } catch {
    void jalan(); // outside a request
  }
}

const pgTag = (t: Table) => `pg:${t}`;

function invalidatePg(table: Table) {
  cache.delete(table);
  try {
    revalidateTag(pgTag(table));
  } catch {
    // outside a request
  }
}

async function pgAll<T extends Table>(table: T): Promise<Row<T>[]> {
  return kueri<Row<T>>(sqlSemua(table));
}

const pgShared = <T extends Table>(table: T): Promise<Row<T>[]> =>
  unstable_cache(() => pgAll(table), ["pg-table", table, SCHEMA_KEY], { tags: [pgTag(table)], revalidate: SHARED_S })();

/** Converts a patch/row to Postgres values; a value that doesn't fit is a bug in the caller. */
function nilaiDb<T extends Table>(table: T, c: string, v: unknown): string | null {
  const r = keDb(table, c, v);
  if (!r.ok) throw new HttpError(400, `Nilai ${c} tidak valid: ${r.alasan}`);
  return r.nilai;
}

export async function all<T extends Table>(table: T, fresh = false): Promise<Row<T>[]> {
  if (DEMO) return demoStore()[table].map((r) => ({ ...r })) as Row<T>[];
  const mode = await modeOf(table);
  const hit = cache.get(table);
  if (!fresh && hit && hit.mode === mode && Date.now() - hit.at < MEM_MS) return hit.rows as Row<T>[];
  const rows =
    mode === "sheets"
      ? fresh ? (await readSheet(table)).filter(nonEmpty) : await sharedRead(table)
      : fresh ? await pgAll(table) : await pgShared(table);
  cache.set(table, { at: Date.now(), rows, mode });
  return rows as Row<T>[];
}

export async function find<T extends Table>(
  table: T,
  pred: (r: Row<T>) => boolean,
): Promise<Row<T> | undefined> {
  return (await all(table)).find(pred);
}

type Kolom<T extends Table> = (typeof TABLES)[T][number];

/**
 * Rows matching simple filters, e.g. one intern's week:
 *   cari("kegiatan", { user_id: id, tanggal: { dari: senin, sampai: minggu } })
 * On Neon only those rows are read (cached like `all`, cleared by every write);
 * on Sheets it filters the cached table. `urut`/`turun`/`batas` sort and cap the list.
 */
export async function cari<T extends Table>(
  table: T,
  saring: Partial<Record<Kolom<T>, Syarat>>,
  opsi: { fresh?: boolean; urut?: Kolom<T>; turun?: boolean; batas?: number } = {},
): Promise<Row<T>[]> {
  const syarat = Object.entries(saring).filter(([, v]) => v !== undefined) as [string, Syarat][];
  // "Any of none" matches nothing: skip the round trip.
  if (syarat.some(([, v]) => Array.isArray(v) && v.length === 0)) return [];
  const mode = DEMO ? "sheets" : await modeOf(table);
  if (mode === "sheets") {
    let rows = (await all(table, opsi.fresh)).filter((r) => cocok(r as Record<string, string>, syarat));
    if (opsi.urut) {
      const k = opsi.urut as string;
      const arah = opsi.turun ? -1 : 1;
      rows = rows
        .map((r, i) => ({ r: r as Record<string, string>, i }))
        .sort((a, b) => arah * (a.r[k].localeCompare(b.r[k]) || a.i - b.i))
        .map((x) => x.r as Row<T>);
    }
    return opsi.batas ? rows.slice(0, opsi.batas) : rows;
  }
  const s = sqlCari(table, syarat, { urut: opsi.urut as string | undefined, turun: opsi.turun, batas: opsi.batas });
  if (opsi.fresh) return kueri<Row<T>>(s.text, s.params);
  return unstable_cache(() => kueri<Row<T>>(s.text, s.params), ["pg-cari", table, SCHEMA_KEY, JSON.stringify(s)], {
    tags: [pgTag(table)],
    revalidate: SHARED_S,
  })();
}

export async function insert<T extends Table>(table: T, row: Partial<Row<T>>): Promise<Row<T>> {
  const mode = await modeOf(table);
  if (mode === "sheets") return sheetInsert(table, row);
  if (mode === "kunci") tolakSaatPindah(table);
  const full = toRow(table, toValues(table, row));
  const cols = TABLES[table] as readonly string[];
  const vals = cols.map((c) => nilaiDb(table, c, (full as Record<string, string>)[c]));
  const s = sqlTambah(table, [vals], false);
  await kueri(s.text, s.params);
  invalidatePg(table);
  cerminKeSheets(table, () => sheetInsert(table, row));
  return full;
}

export async function update<T extends Table>(
  table: T,
  id: string,
  patch: Partial<Row<T>>,
  keyCol = "id",
): Promise<Row<T> | undefined> {
  const mode = await modeOf(table);
  if (mode === "sheets") return sheetUpdate(table, id, patch, keyCol);
  if (mode === "kunci") tolakSaatPindah(table);
  const cols = TABLES[table] as readonly string[];
  const entries = Object.entries(patch).filter(([c]) => cols.includes(c) && c !== keyCol);
  let row: Row<T> | undefined;
  if (!entries.length) {
    row = (await pgAll(table)).find((r) => (r as Record<string, string>)[keyCol] === id);
  } else {
    const s = sqlUbah(table, keyCol, id, entries.map(([c, v]) => [c, nilaiDb(table, c, v)]));
    [row] = await kueri<Row<T>>(s.text, s.params);
  }
  invalidatePg(table);
  if (row) cerminKeSheets(table, () => sheetUpdate(table, id, patch, keyCol));
  return row;
}

/**
 * Applies the same patch to every row that matches. Returns how many rows changed.
 */
export async function updateWhere<T extends Table>(
  table: T,
  pred: (r: Row<T>) => boolean,
  patch: Partial<Row<T>>,
): Promise<number> {
  const mode = await modeOf(table);
  if (mode === "sheets") return sheetUpdateWhere(table, pred, patch);
  if (mode === "kunci") tolakSaatPindah(table);
  const ids = (await pgAll(table)).filter(pred).map((r) => (r as Record<string, string>).id);
  if (!ids.length) return 0;
  const cols = TABLES[table] as readonly string[];
  const entries = Object.entries(patch).filter(([c]) => cols.includes(c) && c !== "id");
  const s = sqlUbahBanyak(table, ids, entries.map(([c, v]) => [c, nilaiDb(table, c, v)]));
  await kueri(s.text, s.params);
  invalidatePg(table);
  cerminKeSheets(table, () => sheetUpdateWhere(table, pred, patch));
  return ids.length;
}

export async function remove<T extends Table>(table: T, id: string, keyCol = "id"): Promise<boolean> {
  const mode = await modeOf(table);
  if (mode === "sheets") return sheetRemove(table, id, keyCol);
  if (mode === "kunci") tolakSaatPindah(table);
  const s = sqlHapus(table, keyCol, id);
  const rows = await kueri(`${s.text} returning 1 as ok`, s.params);
  invalidatePg(table);
  if (rows.length) cerminKeSheets(table, () => sheetRemove(table, id, keyCol));
  return rows.length > 0;
}

// ---------- For the move (lib/migrasi.ts) ----------

/** Raw Sheets access, whatever the table's mode. */
export const sheetsLangsung = {
  /** Every non-empty row as in the sheet, with its sheet row number (2 = first data row). */
  async baca<T extends Table>(table: T): Promise<{ baris: number; row: Row<T> }[]> {
    const rows = await readSheet(table);
    return rows.flatMap((row, i) => (nonEmpty(row) ? [{ baris: i + 2, row }] : []));
  },
  /** Replaces all data rows of a tab with these rows (header stays). Used only to roll back. */
  async tulisUlang<T extends Table>(table: T, rows: Row<T>[]) {
    await ensureSchema();
    await authReady();
    await serial(async () => {
      const api = getSheets();
      await api.spreadsheets.values.clear({
        spreadsheetId: env.sheetId,
        range: `${table}!A2:${colLetter(TABLES[table].length)}`,
      });
      if (rows.length) {
        await api.spreadsheets.values.update({
          spreadsheetId: env.sheetId,
          range: `${table}!A2:${colLetter(TABLES[table].length)}${rows.length + 1}`,
          valueInputOption: "RAW",
          requestBody: { values: rows.map((r) => toValues(table, r)) },
        });
      }
    });
    invalidate(table);
  },
};

/** Drops every cached copy of a table (both stores). */
export function lupakanCache(table: Table) {
  invalidate(table);
  invalidatePg(table);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function nowIso(): string {
  return new Date().toISOString();
}

// ---------- Pengaturan (settings) ----------
export const DEFAULT_SETTINGS = {
  nama_instansi: "Nama Instansi",
  ukuran_kertas: "B5", // B5 | A4
  hari_kerja: "6", // 5 = Senin–Jumat, 6 = Senin–Sabtu
  pustaka_publik: "0", // 1 = halaman publik /pustaka aktif (default mati)
  pustaka_publik_index: "0", // 1 = boleh diindeks mesin pencari (default tidak)
  jam_pengingat: "16", // hour (WIB) for the daily reminder to interns; "" = off
  ringkasan_mingguan: "ya", // Monday-morning summary for mentors: ya | tidak
} as const;
export type Settings = Record<keyof typeof DEFAULT_SETTINGS, string>;

export async function getSettings(): Promise<Settings> {
  const rows = await all("pengaturan");
  const s: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.kunci) s[r.kunci] = r.nilai;
  return s as Settings;
}

export async function setSetting(kunci: string, nilai: string) {
  const ok = await update("pengaturan", kunci, { nilai }, "kunci");
  if (!ok) await insert("pengaturan", { kunci, nilai });
}
