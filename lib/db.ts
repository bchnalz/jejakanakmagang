import "server-only";
import { getSheets } from "./google";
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
  ],
  kegiatan: [
    "id", "user_id", "tanggal", "jam_mulai", "jam_selesai", "uraian",
    "kategori", "dibuat_pada", "diubah_pada",
  ],
  foto: [
    "id", "kegiatan_id", "user_id", "drive_file_id", "keterangan", "urutan",
    "dibuat_pada",
  ],
  chat: ["id", "user_id", "tipe", "isi", "stiker_id", "dikirim_pada"],
  stiker: ["id", "nama", "drive_file_id", "urutan", "aktif"],
  notif: ["id", "user_id", "endpoint", "langganan", "dibuat_pada"],
  pengaturan: ["kunci", "nilai"],
} as const;

export type Table = keyof typeof TABLES;
export type Row<T extends Table> = Record<(typeof TABLES)[T][number], string>;

export type User = Row<"users">;
export type Kegiatan = Row<"kegiatan">;
export type Foto = Row<"foto">;
export type Chat = Row<"chat">;
export type Stiker = Row<"stiker">;
export type Notif = Row<"notif">;

const CACHE_MS = 4000;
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

function colLetter(n: number): string {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Creates missing tabs + header rows once per server instance. Returns tab name -> sheetId. */
export function ensureSchema(): Promise<Map<string, number>> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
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
    })().catch((e) => {
      schemaPromise = null;
      throw e;
    });
  }
  return schemaPromise;
}

function toRow<T extends Table>(table: T, values: string[]): Row<T> {
  const row = {} as Record<string, string>;
  TABLES[table].forEach((c, i) => (row[c] = values[i] ?? ""));
  return row as Row<T>;
}

function toValues<T extends Table>(table: T, row: Partial<Row<T>>): string[] {
  return TABLES[table].map((c) => String((row as Record<string, string>)[c] ?? ""));
}

export async function all<T extends Table>(table: T, fresh = false): Promise<Row<T>[]> {
  if (DEMO) return demoStore()[table].map((r) => ({ ...r })) as Row<T>[];
  const hit = cache.get(table);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.rows as Row<T>[];
  await ensureSchema();
  const res = await getSheets().spreadsheets.values.get({
    spreadsheetId: env.sheetId,
    range: `${table}!A2:${colLetter(TABLES[table].length)}`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  const rows = (res.data.values ?? [])
    .map((v) => toRow(table, v.map((x) => String(x ?? ""))))
    .filter((r) => Object.values(r).some((x) => x !== ""));
  cache.set(table, { at: Date.now(), rows });
  return rows;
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
  await serial(() => getSheets().spreadsheets.values.append({
    spreadsheetId: env.sheetId,
    range: `${table}!A1`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [toValues(table, row)] },
  }));
  cache.delete(table);
  return toRow(table, toValues(table, row));
}

/** Locate the sheet row number (1-based) of a record by its key column. */
async function rowNumber<T extends Table>(table: T, key: string, keyCol = "id"): Promise<number> {
  const rows = await all(table, true);
  const idx = rows.findIndex((r) => (r as Record<string, string>)[keyCol] === key);
  return idx < 0 ? -1 : idx + 2;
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
    const n = await rowNumber(table, id, keyCol);
    if (n < 0) return undefined;
    const current = (await all(table))[n - 2];
    const next = { ...current, ...patch } as Row<T>;
    await getSheets().spreadsheets.values.update({
      spreadsheetId: env.sheetId,
      range: `${table}!A${n}:${colLetter(TABLES[table].length)}${n}`,
      valueInputOption: "RAW",
      requestBody: { values: [toValues(table, next)] },
    });
    cache.delete(table);
    return next;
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
    const n = await rowNumber(table, id, keyCol);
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
    cache.delete(table);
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
