// SQL for the JAM tables in Postgres (Neon). Pure functions, no database access,
// so they can be tested against any Postgres. lib/pg.ts runs them.
//
// The app keeps seeing every value as a string, exactly as with Google Sheets:
// dates come back as "YYYY-MM-DD", timestamps as ISO "…Z", numbers as text,
// and an empty value is "" (stored as NULL in typed columns).

import { TABLES, type Table } from "./tabel";

export type Jenis = "teks" | "tanggal" | "waktu" | "angka";

/** Typed columns; everything else is text. */
const JENIS: Partial<Record<Table, Record<string, Jenis>>> = {
  users: { tgl_mulai: "tanggal", tgl_selesai: "tanggal", didaftar_pada: "waktu", disetujui_pada: "waktu" },
  kegiatan: { tanggal: "tanggal", dibuat_pada: "waktu", diubah_pada: "waktu" },
  foto: { urutan: "angka", dibuat_pada: "waktu" },
  chat: { dikirim_pada: "waktu" },
  stiker: { urutan: "angka" },
  notif: { dibuat_pada: "waktu" },
  karya: {
    ditinjau_pada: "waktu", persetujuan_pada: "waktu", dibuat_pada: "waktu", diubah_pada: "waktu", publik_pada: "waktu",
  },
  karya_gambar: { urutan: "angka", dibuat_pada: "waktu" },
  catatan: { tanggal: "tanggal", dibuat_pada: "waktu" },
};

export const jenis = (t: Table, c: string): Jenis => JENIS[t]?.[c] ?? "teks";

/** Primary key. Settings are per installation ("" = the default one). */
export const KUNCI: Record<Table, string[]> = Object.fromEntries(
  (Object.keys(TABLES) as Table[]).map((t) => [t, t === "pengaturan" ? ["instalasi", "kunci"] : ["id"]]),
) as Record<Table, string[]>;

/** Column the app looks rows up by ("kunci" for settings). */
export const kunciApp = (t: Table) => (t === "pengaturan" ? "kunci" : "id");

const TIPE: Record<Jenis, string> = { teks: "text", tanggal: "date", waktu: "timestamptz", angka: "integer" };
export const q = (c: string) => `"${c.replace(/"/g, '""')}"`;

/** Every table gets `instalasi` (users already has it as a regular column). */
const punyaInstalasi = (t: Table) => (TABLES[t] as readonly string[]).includes("instalasi");

const INDEKS: Partial<Record<Table, string[][]>> = {
  users: [["email"], ["instalasi", "peran", "status"]],
  kegiatan: [["user_id", "tanggal"]],
  foto: [["kegiatan_id", "urutan"]],
  catatan: [["magang_id", "tanggal"]],
  chat: [["instalasi", "dikirim_pada"]],
  notif: [["user_id"], ["endpoint"]],
  karya: [["status", "tampil_publik"]],
  karya_gambar: [["karya_id", "urutan"]],
};

/**
 * CREATE statements, all safe to run again. `_baris` keeps the order rows were
 * added (like rows in a sheet), so lists come back in the same order as before.
 * No foreign keys yet: old sheet data may hold orphans (see the copy report).
 */
export function skemaJam(): string[] {
  const out: string[] = [];
  for (const t of Object.keys(TABLES) as Table[]) {
    const kolom = [
      `_baris bigint generated always as identity`,
      ...(punyaInstalasi(t) ? [] : [`instalasi text not null default ''`]),
      ...(TABLES[t] as readonly string[]).map((c) =>
        jenis(t, c) === "teks" ? `${q(c)} text not null default ''` : `${q(c)} ${TIPE[jenis(t, c)]}`,
      ),
      `primary key (${KUNCI[t].map(q).join(", ")})`,
    ];
    out.push(`create table if not exists ${q(t)} (\n  ${kolom.join(",\n  ")}\n)`);
    out.push(`create index if not exists ${q(`${t}_baris_idx`)} on ${q(t)} (_baris)`);
    for (const cols of INDEKS[t] ?? []) {
      out.push(`create index if not exists ${q(`${t}_${cols.join("_")}_idx`)} on ${q(t)} (${cols.map(q).join(", ")})`);
    }
  }
  // Which store each table uses right now, and the last copy report.
  out.push(`create table if not exists jam_migrasi (
  tabel        text primary key,
  mode         text not null default 'sheets' check (mode in ('sheets', 'kunci', 'neon')),
  tulis_balik  boolean not null default false,
  laporan      jsonb,
  diubah_oleh  text not null default '',
  diubah_pada  timestamptz not null default now()
)`);
  return out;
}

/** SELECT list that turns every column back into the string the app expects. */
export function kolomBaca(t: Table): string {
  return (TABLES[t] as readonly string[])
    .map((c) => {
      switch (jenis(t, c)) {
        case "tanggal":
          return `coalesce(to_char(${q(c)}, 'YYYY-MM-DD'), '') as ${q(c)}`;
        case "waktu":
          return `coalesce(to_char(${q(c)} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), '') as ${q(c)}`;
        case "angka":
          return `coalesce(${q(c)}::text, '') as ${q(c)}`;
        default:
          return q(c);
      }
    })
    .join(", ");
}

export function sqlSemua(t: Table): string {
  return `select ${kolomBaca(t)} from ${q(t)} order by _baris`;
}

/** Sheets serial day number (days since 1899-12-30), as Sheets returns hand-typed dates. */
function dariSerial(n: number): string {
  return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 10);
}

/**
 * Turns an app/sheet string into the value stored in Postgres.
 * Returns { ok: false } for a value that does not fit the column, so the
 * caller can report it instead of guessing.
 */
export function keDb(t: Table, c: string, v: unknown): { ok: true; nilai: string | null } | { ok: false; alasan: string } {
  const s = v === null || v === undefined ? "" : String(v).trim();
  const j = jenis(t, c);
  if (j === "teks") return { ok: true, nilai: v === null || v === undefined ? "" : String(v) };
  if (s === "") return { ok: true, nilai: null };
  if (j === "tanggal") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))) return { ok: true, nilai: s };
    if (/^\d{4}-\d{2}-\d{2}T/.test(s) && !Number.isNaN(Date.parse(s))) return { ok: true, nilai: s.slice(0, 10) };
    if (/^\d{5}(\.\d+)?$/.test(s)) return { ok: true, nilai: dariSerial(Number(s)) };
    return { ok: false, alasan: "bukan tanggal (YYYY-MM-DD)" };
  }
  if (j === "waktu") {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) && !Number.isNaN(Date.parse(s))) return { ok: true, nilai: new Date(s).toISOString() };
    return { ok: false, alasan: "bukan waktu ISO" };
  }
  if (/^-?\d+(\.0+)?$/.test(s) && Math.abs(Number(s)) < 2 ** 31) return { ok: true, nilai: String(Math.trunc(Number(s))) };
  return { ok: false, alasan: "bukan angka bulat" };
}

const nilaiParam = (t: Table, c: string, i: number) => {
  const j = jenis(t, c);
  return j === "teks" ? `$${i}` : `$${i}::${TIPE[j]}`;
};

/**
 * Multi-row INSERT. `timpa` = upsert (copy from Sheets: running it again changes
 * nothing); otherwise an existing key is left alone, so a retried request never
 * makes a copy. Values must already be converted with keDb.
 */
export function sqlTambah(t: Table, baris: (string | null)[][], timpa: boolean): { text: string; params: (string | null)[] } {
  const cols = TABLES[t] as readonly string[];
  const params: (string | null)[] = [];
  const values = baris.map((v) => {
    const ph = cols.map((c, i) => {
      params.push(v[i]);
      return nilaiParam(t, c, params.length);
    });
    return `(${ph.join(", ")})`;
  });
  const konflik = timpa
    ? `do update set ${cols.filter((c) => !KUNCI[t].includes(c)).map((c) => `${q(c)} = excluded.${q(c)}`).join(", ")}`
    : "do nothing";
  return {
    text: `insert into ${q(t)} (${cols.map(q).join(", ")}) values ${values.join(", ")} on conflict (${KUNCI[t].map(q).join(", ")}) ${konflik}`,
    params,
  };
}

/** UPDATE one row (by the app's key column) and return it as the app sees it. */
export function sqlUbah(t: Table, kunci: string, nilaiKunci: string, patch: [string, string | null][]) {
  const params: (string | null)[] = [nilaiKunci];
  const set = patch.map(([c, v]) => {
    params.push(v);
    return `${q(c)} = ${nilaiParam(t, c, params.length)}`;
  });
  return {
    text: `update ${q(t)} set ${set.join(", ")} where ${q(kunci)} = $1 returning ${kolomBaca(t)}`,
    params,
  };
}

/** UPDATE many rows by id with the same patch. */
export function sqlUbahBanyak(t: Table, ids: string[], patch: [string, string | null][]) {
  const params: unknown[] = [ids];
  const set = patch.map(([c, v]) => {
    params.push(v);
    return `${q(c)} = ${nilaiParam(t, c, params.length)}`;
  });
  return { text: `update ${q(t)} set ${set.join(", ")} where id = any($1::text[])`, params };
}

export function sqlHapus(t: Table, kunci: string, nilai: string) {
  return { text: `delete from ${q(t)} where ${q(kunci)} = $1`, params: [nilai] };
}

/** Removes rows whose key is not in the list (rows deleted in Sheets since an earlier copy). */
export function sqlHapusSelain(t: Table, kunci: string[]) {
  const k = kunciApp(t);
  return { text: `delete from ${q(t)} where not (${q(k)} = any($1::text[]))`, params: [kunci] };
}

/** A filter on one column: one value, any of several values, or a range (inclusive; `setelah` is strict). */
export type Syarat = string | string[] | { dari?: string; sampai?: string; setelah?: string };

/**
 * SELECT with simple filters, for the busy pages (one intern's week, latest chat):
 * reads only the rows needed instead of the whole table.
 */
export function sqlCari(
  t: Table,
  saring: [string, Syarat][],
  opsi: { urut?: string; turun?: boolean; batas?: number } = {},
): { text: string; params: unknown[] } {
  const params: unknown[] = [];
  const cast = (c: string) => (jenis(t, c) === "teks" ? "" : `::${TIPE[jenis(t, c)]}`);
  const where: string[] = [];
  for (const [c, s] of saring) {
    if (!(TABLES[t] as readonly string[]).includes(c)) throw new Error(`Kolom ${c} tidak ada di ${t}`);
    if (Array.isArray(s)) {
      params.push(s);
      where.push(`${q(c)} = any($${params.length}${cast(c) ? `${cast(c)}[]` : "::text[]"})`);
    } else if (typeof s === "string") {
      params.push(s);
      where.push(`${q(c)} = $${params.length}${cast(c)}`);
    } else {
      if (s.dari !== undefined) {
        params.push(s.dari);
        where.push(`${q(c)} >= $${params.length}${cast(c)}`);
      }
      if (s.sampai !== undefined) {
        params.push(s.sampai);
        where.push(`${q(c)} <= $${params.length}${cast(c)}`);
      }
      if (s.setelah !== undefined) {
        params.push(s.setelah);
        where.push(`${q(c)} > $${params.length}${cast(c)}`);
      }
    }
  }
  const arah = opsi.turun ? "desc" : "asc";
  const urut = opsi.urut ? `${q(opsi.urut)} ${arah}, _baris ${arah}` : "_baris";
  const batas = opsi.batas ? ` limit ${Math.max(1, Math.floor(opsi.batas))}` : "";
  return {
    text: `select ${kolomBaca(t)} from ${q(t)}${where.length ? ` where ${where.join(" and ")}` : ""} order by ${urut}${batas}`,
    params,
  };
}

/** The same filter in JavaScript, for Sheets and demo mode (values compared as the app's strings). */
export function cocok(row: Record<string, string>, saring: [string, Syarat][]): boolean {
  return saring.every(([c, s]) => {
    const v = row[c] ?? "";
    if (Array.isArray(s)) return s.includes(v);
    if (typeof s === "string") return v === s;
    if (v === "") return false; // like SQL: an empty (NULL) value never falls in a range
    return (
      (s.dari === undefined || v >= s.dari) &&
      (s.sampai === undefined || v <= s.sampai) &&
      (s.setelah === undefined || v > s.setelah)
    );
  });
}
