import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { DEMO } from "../demo";
import { AREA_AWAL, type Titik } from "./geo";
import { HARI_NORMAL_AWAL, SHIFT_AWAL, type Shift } from "./jadwal";
import { SKEMA } from "./skema";

/**
 * Attendance lives in Postgres (Neon), not in Google Sheets: it is written by
 * many people at the same minute and must never lose or double a row.
 * Every row carries `instalasi`, so other hospital units use the same tables
 * with their own area, shifts and people. Access per installation is enforced
 * here on the server: every query filters by the caller's installation.
 *
 * Connection: DATABASE_URL (Neon's connection string, set in Vercel). The tables
 * are created automatically on first use (lib/absensi/skema.ts).
 * In demo mode (JAM_DEMO=1) everything is kept in memory instead.
 */

export type Absen = {
  id: string;
  instalasi: string;
  user_id: string;
  tanggal: string;
  shift: string;
  jadwal_masuk: string | null;
  jadwal_pulang: string | null;
  masuk_pada: string | null;
  masuk_lat: number | null;
  masuk_lng: number | null;
  masuk_akurasi: number | null;
  masuk_offline: boolean;
  pulang_pada: string | null;
  pulang_lat: number | null;
  pulang_lng: number | null;
  pulang_akurasi: number | null;
  pulang_offline: boolean;
  terlambat_menit: number;
  pulang_cepat_menit: number;
  status: "hadir" | "izin" | "sakit";
  keterangan: string;
  dikoreksi: boolean;
  dibuat_pada: string;
  diubah_pada: string;
};

export type Pengajuan = {
  id: string;
  instalasi: string;
  user_id: string;
  tanggal: string;
  jenis: "koreksi" | "izin" | "sakit";
  shift: string;
  masuk_jam: string;
  pulang_jam: string;
  alasan: string;
  status: "menunggu" | "disetujui" | "ditolak";
  diajukan_oleh: string;
  diputus_oleh: string;
  diputus_pada: string | null;
  catatan: string;
  dibuat_pada: string;
};

export type LogAbsen = {
  id?: number;
  instalasi: string;
  user_id: string;
  absensi_id: string | null;
  pengajuan_id: string | null;
  aktor_id: string;
  aksi: string;
  sebelum: unknown;
  sesudah: unknown;
  alasan: string;
  pada?: string;
};

export type PengaturanAbsen = {
  /** Display name of the installation, e.g. "Instalasi Rawat Inap". */
  nama: string;
  area: Titik[];
  shift: Shift[];
  /** Working days per week for recaps (5, 6 or 7); null = app-wide setting. */
  hari_kerja: number | null;
  diubah_oleh: string;
  diubah_pada: string | null;
};

/** Installation used when a person has none set (env JAM_INSTALASI, default "utama"). */
export const INSTALASI_AWAL = slugInstalasi(process.env.JAM_INSTALASI || "") || "utama";

export function slugInstalasi(v: string): string {
  return v.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

/** Which installation a person belongs to (users.instalasi in the sheet). */
export function instalasiOf(u: { instalasi?: string }): string {
  return slugInstalasi(u.instalasi ?? "") || INSTALASI_AWAL;
}

export function absensiSiap(): boolean {
  return DEMO || !!dbUrl();
}

function dbUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
}

export class BelumDiatur extends Error {
  constructor() {
    super("Absensi belum disambungkan ke database. Lihat Admin › Absensi.");
  }
}

// ---------- Postgres (Neon over HTTP) ----------

let client: NeonQueryFunction<false, false> | null = null;
let skemaSiap: Promise<void> | null = null;

/** Creates the tables once per server instance (one cheap check when they exist). */
function pastikanSkema(sql: NeonQueryFunction<false, false>) {
  if (!skemaSiap) {
    skemaSiap = (async () => {
      // Checks the NEWEST table: when it exists, every earlier statement has run too.
      const [r] = await sql.query("select to_regclass('public.absensi_notif') is not null as ada");
      if ((r as { ada: boolean }).ada) return;
      for (const q of SKEMA) await sql.query(q);
    })().catch((e) => {
      skemaSiap = null;
      throw e;
    });
  }
  return skemaSiap;
}

/** Runs one parameterised query ($1, $2, …) and returns plain rows (timestamps as ISO strings). */
async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const url = dbUrl();
  if (!url) throw new BelumDiatur();
  client ??= neon(url);
  await pastikanSkema(client);
  const rows = (await client.query(text, params)) as Record<string, unknown>[];
  return rows.map((r) => {
    for (const k of Object.keys(r)) if (r[k] instanceof Date) r[k] = (r[k] as Date).toISOString();
    return r as T;
  });
}

// `tanggal` is a date column: read it back as text so it stays "YYYY-MM-DD".
const KOLOM_ABSEN = [
  "id", "instalasi", "user_id", "tanggal::text as tanggal", "shift", "jadwal_masuk", "jadwal_pulang",
  "masuk_pada", "masuk_lat", "masuk_lng", "masuk_akurasi", "masuk_offline",
  "pulang_pada", "pulang_lat", "pulang_lng", "pulang_akurasi", "pulang_offline",
  "terlambat_menit", "pulang_cepat_menit", "status", "keterangan", "dikoreksi", "dibuat_pada", "diubah_pada",
].join(", ");
const KOLOM_PENGAJUAN = [
  "id", "instalasi", "user_id", "tanggal::text as tanggal", "jenis", "shift", "masuk_jam", "pulang_jam", "alasan",
  "status", "diajukan_oleh", "diputus_oleh", "diputus_pada", "catatan", "dibuat_pada",
].join(", ");
const KOLOM_ISI = [
  "user_id", "tanggal", "shift", "jadwal_masuk", "jadwal_pulang",
  "masuk_pada", "masuk_lat", "masuk_lng", "masuk_akurasi", "masuk_offline",
  "pulang_pada", "pulang_lat", "pulang_lng", "pulang_akurasi", "pulang_offline",
  "terlambat_menit", "pulang_cepat_menit", "status", "keterangan", "dikoreksi",
] as const;
type IsiAbsen = Omit<Absen, "id" | "dibuat_pada" | "diubah_pada" | "instalasi">;
const nilaiIsi = (row: IsiAbsen) => KOLOM_ISI.map((k) => row[k]);
const tempat = (n: number, mulai = 1) => Array.from({ length: n }, (_, i) => `$${i + mulai}`).join(", ");
const UUID = /^[0-9a-f-]{36}$/i;

// ---------- Demo store ----------
type DemoDb = { absensi: Absen[]; pengajuan: Pengajuan[]; log: LogAbsen[]; pengaturan: Record<string, PengaturanAbsen>; shiftUser: Record<string, string>; notif: Set<string> };
const g = globalThis as unknown as { __jamAbsen?: DemoDb };
function demo(): DemoDb {
  if (!g.__jamAbsen) g.__jamAbsen = { absensi: seedDemo(), pengajuan: [], log: [], pengaturan: {}, shiftUser: {}, notif: new Set() };
  return g.__jamAbsen;
}

/** A few past days for the demo interns, so recaps have something to show. */
function seedDemo(): Absen[] {
  const out: Absen[] = [];
  const hari = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 864e5).toISOString().slice(0, 10);
  const t = (d: string, j: string) => new Date(`${d}T${j}:00+07:00`).toISOString();
  const lat = -7.4652, lng = 112.7158;
  const baris = (user_id: string, n: number, masuk: string, pulang: string | null, telat: number, status: Absen["status"] = "hadir", ket = ""): Absen => {
    const d = hari(n);
    return {
      id: crypto.randomUUID(), instalasi: INSTALASI_AWAL, user_id, tanggal: d, shift: "normal",
      jadwal_masuk: t(d, "07:00"), jadwal_pulang: t(d, "14:15"),
      masuk_pada: status === "hadir" ? t(d, masuk) : null, masuk_lat: lat, masuk_lng: lng, masuk_akurasi: 12, masuk_offline: false,
      pulang_pada: status === "hadir" && pulang ? t(d, pulang) : null, pulang_lat: lat, pulang_lng: lng, pulang_akurasi: 15, pulang_offline: n === 2,
      terlambat_menit: telat, pulang_cepat_menit: 0, status, keterangan: ket, dikoreksi: status !== "hadir",
      dibuat_pada: t(d, masuk || "07:00"), diubah_pada: t(d, masuk || "07:00"),
    };
  };
  for (let n = 1; n <= 6; n++) {
    out.push(baris("u-budi", n, n === 3 ? "07:12" : "06:52", "14:20", n === 3 ? 12 : 0));
    out.push(n === 2 ? baris("u-sari", n, "", null, 0, "sakit", "Demam") : baris("u-sari", n, n === 5 ? "07:03" : "06:58", n === 4 ? null : "14:16", n === 5 ? 3 : 0));
  }
  return out;
}
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// ---------- Settings (area + shifts) ----------

/**
 * Shifts saved before weekday hours existed have no `hari`: Normal then gets its
 * Friday/Saturday hours. Once the admin saves shifts, `hari` is always present
 * (possibly empty), so their choice is kept as is.
 */
function lengkapiShift(list: Shift[]): Shift[] {
  return list.map((s) => (s.hari === undefined && s.kode === "normal" ? { ...s, hari: HARI_NORMAL_AWAL } : s));
}

export async function bacaPengaturan(ins: string): Promise<PengaturanAbsen> {
  const bawaan: PengaturanAbsen = { nama: "", area: AREA_AWAL, shift: SHIFT_AWAL, hari_kerja: null, diubah_oleh: "", diubah_pada: null };
  if (DEMO) return demo().pengaturan[ins] ?? bawaan;
  const [r] = await q<PengaturanAbsen>("select nama, area, shift, hari_kerja, diubah_oleh, diubah_pada from absensi_pengaturan where instalasi = $1", [ins]);
  if (!r) return bawaan;
  return {
    nama: r.nama ?? "",
    hari_kerja: r.hari_kerja === 5 || r.hari_kerja === 6 || r.hari_kerja === 7 ? r.hari_kerja : null,
    area: Array.isArray(r.area) && r.area.length >= 3 ? r.area : AREA_AWAL,
    shift: Array.isArray(r.shift) && r.shift.length ? lengkapiShift(r.shift) : SHIFT_AWAL,
    diubah_oleh: r.diubah_oleh ?? "",
    diubah_pada: r.diubah_pada,
  };
}

export async function simpanPengaturan(ins: string, p: PengaturanAbsen) {
  if (DEMO) {
    demo().pengaturan[ins] = p;
    return;
  }
  await q(
    `insert into absensi_pengaturan (instalasi, nama, area, shift, hari_kerja, diubah_oleh, diubah_pada)
     values ($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7)
     on conflict (instalasi) do update set nama = excluded.nama, area = excluded.area, shift = excluded.shift,
       hari_kerja = excluded.hari_kerja, diubah_oleh = excluded.diubah_oleh, diubah_pada = excluded.diubah_pada`,
    [ins, p.nama, JSON.stringify(p.area), JSON.stringify(p.shift), p.hari_kerja, p.diubah_oleh, p.diubah_pada],
  );
}

// ---------- Assigned shift per intern ----------

/** Assigned shift codes of an installation's interns (user_id -> kode). Interns without one are absent. */
export async function daftarShiftUser(ins: string): Promise<Record<string, string>> {
  if (DEMO) {
    const d = demo().shiftUser;
    return Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith(ins + "|")).map(([k, v]) => [k.slice(ins.length + 1), v]));
  }
  const rows = await q<{ user_id: string; shift: string }>("select user_id, shift from absensi_shift_user where instalasi = $1", [ins]);
  return Object.fromEntries(rows.map((r) => [r.user_id, r.shift]));
}

export async function shiftUser(ins: string, userId: string): Promise<string | undefined> {
  if (DEMO) return demo().shiftUser[`${ins}|${userId}`];
  const [r] = await q<{ shift: string }>("select shift from absensi_shift_user where instalasi = $1 and user_id = $2", [ins, userId]);
  return r?.shift;
}

export async function aturShiftUser(ins: string, userId: string, shift: string, aktor: string) {
  if (DEMO) {
    demo().shiftUser[`${ins}|${userId}`] = shift;
    return;
  }
  await q(
    `insert into absensi_shift_user (instalasi, user_id, shift, diubah_oleh, diubah_pada) values ($1, $2, $3, $4, now())
     on conflict (instalasi, user_id) do update set shift = excluded.shift, diubah_oleh = excluded.diubah_oleh, diubah_pada = now()`,
    [ins, userId, shift, aktor],
  );
}

// ---------- Attendance rows ----------

export async function absenUser(ins: string, userId: string, dari: string, sampai: string): Promise<Absen[]> {
  return absenBanyak(ins, [userId], dari, sampai);
}

/** Rows for several interns in a date range (by session date), oldest first. */
export async function absenBanyak(ins: string, userIds: string[] | null, dari: string, sampai: string): Promise<Absen[]> {
  if (userIds && !userIds.length) return [];
  if (DEMO) {
    return demo()
      .absensi.filter((a) => a.instalasi === ins && (!userIds || userIds.includes(a.user_id)) && a.tanggal >= dari && a.tanggal <= sampai)
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
      .map((a) => ({ ...a }));
  }
  return q<Absen>(
    `select ${KOLOM_ABSEN} from absensi where instalasi = $1 and tanggal between $2 and $3
     and ($4::text[] is null or user_id = any($4)) order by tanggal limit 5000`,
    [ins, dari, sampai, userIds],
  );
}

export async function absenPada(ins: string, userId: string, tanggal: string): Promise<Absen | undefined> {
  return (await absenUser(ins, userId, tanggal, tanggal))[0];
}

/** The newest session with a check-in and no check-out yet. */
export async function sesiTerbuka(ins: string, userId: string): Promise<Absen | undefined> {
  if (DEMO) {
    return demo()
      .absensi.filter((a) => a.instalasi === ins && a.user_id === userId && a.masuk_pada && !a.pulang_pada && a.status === "hadir")
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0];
  }
  const [r] = await q<Absen>(
    `select ${KOLOM_ABSEN} from absensi where instalasi = $1 and user_id = $2 and masuk_pada is not null
     and pulang_pada is null and status = 'hadir' order by tanggal desc limit 1`,
    [ins, userId],
  );
  return r;
}

/**
 * Open sessions (checked in, not out) whose scheduled check-out time is between
 * `dari` and `sampai`, in every installation, that have not had notification `jenis` yet.
 */
export async function sesiLewatPulang(dari: Date, sampai: Date, jenis: string): Promise<Absen[]> {
  if (DEMO) {
    const d = demo();
    return d.absensi.filter((a) => {
      const t = a.jadwal_pulang ? new Date(a.jadwal_pulang).getTime() : NaN;
      return a.masuk_pada && !a.pulang_pada && a.status === "hadir" && t > dari.getTime() && t <= sampai.getTime() && !d.notif.has(`${a.id}:${jenis}`);
    });
  }
  return q<Absen>(
    `select ${KOLOM_ABSEN} from absensi a where masuk_pada is not null and pulang_pada is null and status = 'hadir'
     and jadwal_pulang > $1 and jadwal_pulang <= $2
     and not exists (select 1 from absensi_notif n where n.absensi_id = a.id and n.jenis = $3)`,
    [dari.toISOString(), sampai.toISOString(), jenis],
  );
}

/**
 * Marks notification `jenis` as sent for these sessions and returns the ids this call
 * claimed: a session another (overlapping) call already claimed is left out.
 */
export async function klaimNotif(rows: Pick<Absen, "id" | "instalasi" | "user_id">[], jenis: string): Promise<string[]> {
  if (!rows.length) return [];
  if (DEMO) {
    const d = demo();
    return rows.filter((r) => !d.notif.has(`${r.id}:${jenis}`) && d.notif.add(`${r.id}:${jenis}`)).map((r) => r.id);
  }
  const out = await q<{ absensi_id: string }>(
    `insert into absensi_notif (absensi_id, jenis, instalasi, user_id)
     select x.id::uuid, $2, x.instalasi, x.user_id from jsonb_to_recordset($1::jsonb) as x(id text, instalasi text, user_id text)
     on conflict do nothing returning absensi_id::text`,
    [JSON.stringify(rows.map(({ id, instalasi, user_id }) => ({ id, instalasi, user_id }))), jenis],
  );
  return out.map((r) => r.absensi_id);
}

/**
 * Adds a check-in. If the same intern already has a row for that date (a retry
 * after lost signal, or a double slide), nothing changes and the saved row is returned.
 * The unique key (instalasi, user_id, tanggal) makes this safe even for two requests at once.
 */
export async function tambahMasuk(ins: string, row: IsiAbsen): Promise<{ row: Absen; baru: boolean }> {
  if (DEMO) {
    const ada = demo().absensi.find((a) => a.instalasi === ins && a.user_id === row.user_id && a.tanggal === row.tanggal);
    if (ada) return { row: ada, baru: false };
    const r: Absen = { ...row, id: uuid(), instalasi: ins, dibuat_pada: now(), diubah_pada: now() };
    demo().absensi.push(r);
    return { row: r, baru: true };
  }
  const [baru] = await q<Absen>(
    `insert into absensi (instalasi, ${KOLOM_ISI.join(", ")}) values ($1, ${tempat(KOLOM_ISI.length, 2)})
     on conflict (instalasi, user_id, tanggal) do nothing returning ${KOLOM_ABSEN}`,
    [ins, ...nilaiIsi(row)],
  );
  if (baru) return { row: baru, baru: true };
  const ada = await absenPada(ins, row.user_id, row.tanggal);
  if (!ada) throw new Error("Absen masuk tidak tersimpan");
  return { row: ada, baru: false };
}

type IsiPulang = Pick<Absen, "pulang_pada" | "pulang_lat" | "pulang_lng" | "pulang_akurasi" | "pulang_offline" | "pulang_cepat_menit">;

/** Sets the check-out only if none is set yet (two slides at once can't both win). */
export async function isiPulang(ins: string, id: string, p: IsiPulang): Promise<Absen | undefined> {
  if (DEMO) {
    const r = demo().absensi.find((a) => a.instalasi === ins && a.id === id && !a.pulang_pada);
    if (!r) return undefined;
    Object.assign(r, p, { diubah_pada: now() });
    return { ...r };
  }
  const [r] = await q<Absen>(
    `update absensi set pulang_pada = $3, pulang_lat = $4, pulang_lng = $5, pulang_akurasi = $6, pulang_offline = $7,
       pulang_cepat_menit = $8, diubah_pada = now()
     where instalasi = $1 and id = $2 and pulang_pada is null returning ${KOLOM_ABSEN}`,
    [ins, id, p.pulang_pada, p.pulang_lat, p.pulang_lng, p.pulang_akurasi, p.pulang_offline, p.pulang_cepat_menit],
  );
  return r;
}

export async function absenById(ins: string, id: string): Promise<Absen | undefined> {
  if (!UUID.test(id)) return undefined;
  if (DEMO) return demo().absensi.find((a) => a.instalasi === ins && a.id === id);
  const [r] = await q<Absen>(`select ${KOLOM_ABSEN} from absensi where instalasi = $1 and id = $2`, [ins, id]);
  return r;
}

/** Creates or replaces the row of an intern's date (corrections, leave). */
export async function tulisAbsen(ins: string, row: IsiAbsen): Promise<Absen> {
  if (DEMO) {
    const ada = demo().absensi.find((a) => a.instalasi === ins && a.user_id === row.user_id && a.tanggal === row.tanggal);
    if (ada) {
      Object.assign(ada, row, { diubah_pada: now() });
      return { ...ada };
    }
    const r: Absen = { ...row, id: uuid(), instalasi: ins, dibuat_pada: now(), diubah_pada: now() };
    demo().absensi.push(r);
    return r;
  }
  const [r] = await q<Absen>(
    `insert into absensi (instalasi, ${KOLOM_ISI.join(", ")}) values ($1, ${tempat(KOLOM_ISI.length, 2)})
     on conflict (instalasi, user_id, tanggal) do update set
       ${KOLOM_ISI.filter((k) => k !== "user_id" && k !== "tanggal").map((k) => `${k} = excluded.${k}`).join(", ")}, diubah_pada = now()
     returning ${KOLOM_ABSEN}`,
    [ins, ...nilaiIsi(row)],
  );
  return r;
}

// ---------- Requests (correction / leave) ----------

export async function tambahPengajuan(ins: string, p: Omit<Pengajuan, "id" | "dibuat_pada" | "instalasi">): Promise<Pengajuan> {
  if (DEMO) {
    const r: Pengajuan = { ...p, id: uuid(), instalasi: ins, dibuat_pada: now() };
    demo().pengajuan.push(r);
    return r;
  }
  const [r] = await q<Pengajuan>(
    `insert into absensi_pengajuan (instalasi, user_id, tanggal, jenis, shift, masuk_jam, pulang_jam, alasan, status, diajukan_oleh)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning ${KOLOM_PENGAJUAN}`,
    [ins, p.user_id, p.tanggal, p.jenis, p.shift, p.masuk_jam, p.pulang_jam, p.alasan, p.status, p.diajukan_oleh],
  );
  return r;
}

export async function daftarPengajuan(ins: string, f: { userIds?: string[]; status?: Pengajuan["status"]; dari?: string; limit?: number }): Promise<Pengajuan[]> {
  if (f.userIds && !f.userIds.length) return [];
  if (DEMO) {
    return demo()
      .pengajuan.filter(
        (p) => p.instalasi === ins && (!f.userIds || f.userIds.includes(p.user_id)) && (!f.status || p.status === f.status) && (!f.dari || p.tanggal >= f.dari),
      )
      .sort((a, b) => b.dibuat_pada.localeCompare(a.dibuat_pada))
      .slice(0, f.limit ?? 200)
      .map((p) => ({ ...p }));
  }
  return q<Pengajuan>(
    `select ${KOLOM_PENGAJUAN} from absensi_pengajuan where instalasi = $1
     and ($2::text[] is null or user_id = any($2)) and ($3::text is null or status = $3) and ($4::date is null or tanggal >= $4)
     order by dibuat_pada desc limit $5`,
    [ins, f.userIds ?? null, f.status ?? null, f.dari ?? null, Math.min(f.limit ?? 200, 500)],
  );
}

/** ins = null looks in every installation (the caller checks access against the row's instalasi). */
export async function pengajuanById(ins: string | null, id: string): Promise<Pengajuan | undefined> {
  if (!UUID.test(id)) return undefined;
  if (DEMO) return demo().pengajuan.find((p) => (ins === null || p.instalasi === ins) && p.id === id);
  const [r] = await q<Pengajuan>(`select ${KOLOM_PENGAJUAN} from absensi_pengajuan where id = $1 and ($2::text is null or instalasi = $2)`, [id, ins]);
  return r;
}

/** Decides a request only while it is still waiting (two mentors can't both decide). */
export async function putuskanPengajuan(
  ins: string,
  id: string,
  p: Pick<Pengajuan, "status" | "diputus_oleh" | "diputus_pada" | "catatan">,
): Promise<Pengajuan | undefined> {
  if (DEMO) {
    const r = demo().pengajuan.find((x) => x.instalasi === ins && x.id === id && x.status === "menunggu");
    if (!r) return undefined;
    Object.assign(r, p);
    return { ...r };
  }
  const [r] = await q<Pengajuan>(
    `update absensi_pengajuan set status = $3, diputus_oleh = $4, diputus_pada = $5, catatan = $6
     where instalasi = $1 and id = $2 and status = 'menunggu' returning ${KOLOM_PENGAJUAN}`,
    [ins, id, p.status, p.diputus_oleh, p.diputus_pada, p.catatan],
  );
  return r;
}

// ---------- Audit log ----------

export async function catatLog(ins: string, l: Omit<LogAbsen, "instalasi">) {
  if (DEMO) {
    demo().log.push({ ...l, instalasi: ins, id: demo().log.length + 1, pada: now() });
    return;
  }
  await q(
    `insert into absensi_log (instalasi, user_id, absensi_id, pengajuan_id, aktor_id, aksi, sebelum, sesudah, alasan)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
    [ins, l.user_id, l.absensi_id, l.pengajuan_id, l.aktor_id, l.aksi, JSON.stringify(l.sebelum ?? null), JSON.stringify(l.sesudah ?? null), l.alasan],
  );
}

export async function logUser(ins: string, userId: string, limit = 100): Promise<LogAbsen[]> {
  if (DEMO) return demo().log.filter((l) => l.instalasi === ins && l.user_id === userId).reverse().slice(0, limit);
  return q<LogAbsen>(`select * from absensi_log where instalasi = $1 and user_id = $2 order by pada desc limit $3`, [ins, userId, limit]);
}

/** Installations that have settings saved, plus the default one. */
export async function daftarInstalasi(): Promise<{ kode: string; nama: string }[]> {
  const rows: { instalasi: string; nama: string }[] = DEMO
    ? Object.entries(demo().pengaturan).map(([instalasi, p]) => ({ instalasi, nama: p.nama }))
    : await q("select instalasi, nama from absensi_pengaturan order by instalasi");
  const out = rows.map((r) => ({ kode: r.instalasi, nama: r.nama || r.instalasi }));
  if (!out.some((r) => r.kode === INSTALASI_AWAL)) out.unshift({ kode: INSTALASI_AWAL, nama: INSTALASI_AWAL });
  return out;
}
