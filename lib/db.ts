import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { authReady, getSheets } from "./google";
import { env } from "./env";
import { DEMO, demoStore } from "./demo";

/**
 * Google Sheets as a tiny database: one tab per table, row 1 = column names.
 * All values are stored as plain strings (valueInputOption RAW).
 */
export const TABLES = {
  users: [
    "id", "email", "nama", "peran", "pembimbing_id", "sekolah", "jurusan",
    "tgl_mulai", "tgl_selesai", "status", "foto_url", "didaftar_pada",
    "disetujui_oleh", "disetujui_pada",
    // Added later, at the END so existing rows keep lining up.
    "foto_drive_id",
    // Notification kinds this person switched off, comma separated (see lib/notif.ts).
    "notif_mati",
    // Hospital unit (absensi area, shifts and data are per installation). Empty = default.
    "instalasi",
  ],
  kegiatan: [
    "id", "user_id", "tanggal", "jam_mulai", "jam_selesai", "uraian",
    "kategori", "dibuat_pada", "diubah_pada",
    // Added later: new columns go at the END so rows already in the sheet keep lining up.
    "ruangan",
  ],
  foto: [
    "id", "kegiatan_id", "user_id", "drive_file_id", "keterangan", "urutan",
    "dibuat_pada",
  ],
  chat: ["id", "user_id", "tipe", "isi", "stiker_id", "dikirim_pada"],
  stiker: ["id", "nama", "drive_file_id", "urutan", "aktif"],
  notif: ["id", "user_id", "endpoint", "langganan", "dibuat_pada"],
  pengaturan: ["kunci", "nilai"],
  // Perpustakaan: works by interns, kept as learning material for later cohorts.
  karya: [
    "id", "user_id", "judul", "jenis", "kategori", "angkatan", "ringkasan", "isi",
    "youtube_id", "status", "catatan_tinjau", "ditinjau_oleh", "ditinjau_pada",
    "persetujuan_pada", "dibuat_pada", "diubah_pada",
    // Added later, at the END. Public page: the author's consent ("ya") and the admin's choice ("ya").
    "izin_publik", "tampil_publik", "publik_oleh", "publik_pada",
  ],
  karya_gambar: ["id", "karya_id", "user_id", "drive_file_id", "urutan", "dibuat_pada"],
  // Mentor notes and "sudah dibaca" marks on one intern's day. No approval workflow:
  // the signature stays in the paper logbook.
  catatan: ["id", "magang_id", "tanggal", "penulis_id", "jenis", "isi", "dibuat_pada"],
} as const;

export type Table = keyof typeof TABLES;
export type Row<T extends Table> = Record<(typeof TABLES)[T][number], string>;

export type User = Row<"users">;
export type Kegiatan = Row<"kegiatan">;
export type Foto = Row<"foto">;
export type Chat = Row<"chat">;
export type Stiker = Row<"stiker">;
export type Notif = Row<"notif">;
export type Karya = Row<"karya">;
export type KaryaGambar = Row<"karya_gambar">;
export type Catatan = Row<"catatan">;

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
const cache = new Map<Table, { at: number; rows: unknown[] }>();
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

export async function all<T extends Table>(table: T, fresh = false): Promise<Row<T>[]> {
  if (DEMO) return demoStore()[table].map((r) => ({ ...r })) as Row<T>[];
  const hit = cache.get(table);
  if (!fresh && hit && Date.now() - hit.at < MEM_MS) return hit.rows as Row<T>[];
  const rows = fresh ? (await readSheet(table)).filter(nonEmpty) : await sharedRead(table);
  cache.set(table, { at: Date.now(), rows });
  return rows as Row<T>[];
}

export async function find<T extends Table>(
  table: T,
  pred: (r: Row<T>) => boolean,
): Promise<Row<T> | undefined> {
  return (await all(table)).find(pred);
}

export async function insert<T extends Table>(table: T, row: Partial<Row<T>>): Promise<Row<T>> {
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

export async function update<T extends Table>(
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
export async function updateWhere<T extends Table>(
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

export async function remove<T extends Table>(table: T, id: string, keyCol = "id"): Promise<boolean> {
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
