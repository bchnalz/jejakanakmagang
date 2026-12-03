import "server-only";
import { HttpError, isStaff } from "../auth";
import { all, getSettings, type User } from "../db";
import { hariAntara, urutanHari } from "../week";
import { hitung, statusHari, type StatusHari } from "./rekap";
import { diDalam, jarakKeArea, type Titik } from "./geo";
import { isJam, jadwalSesi, menitLewat, sesiUntukMasuk, shiftMilik, waktuWib, type Shift, PULANG_SAMPAI_MENIT } from "./jadwal";
import {
  absenBanyak, absenById, absenPada, absensiSiap, bacaPengaturan, instalasiOf, catatLog, isiPulang, pengajuanById, putuskanPengajuan, sesiTerbuka, shiftUser, aturShiftUser,
  tambahMasuk, tambahPengajuan, tulisAbsen, type Absen, type Pengajuan,
} from "./store";

/** GPS readings less precise than this are refused (ask to step outside / wait a moment). */
export const AKURASI_MAKS_M = 150;
/** A reading just outside the line still counts when its own error margin reaches inside (capped). */
const TEPI_MAKS_M = 30;
/** Queued (offline) check-ins may be at most this old when they arrive. */
const OFFLINE_MAKS_JAM = 24;

export type Lokasi = { lat: number; lng: number; akurasi: number };

export function cekLokasi(l: Lokasi, area: Titik[]): { ok: true; jarak: number } | { ok: false; pesan: string } {
  if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng) || Math.abs(l.lat) > 90 || Math.abs(l.lng) > 180) {
    return { ok: false, pesan: "Lokasi tidak terbaca. Nyalakan GPS lalu coba lagi." };
  }
  const akurasi = Number.isFinite(l.akurasi) && l.akurasi > 0 ? l.akurasi : 9999;
  if (akurasi > AKURASI_MAKS_M) {
    return { ok: false, pesan: `Sinyal GPS kurang tepat (±${Math.round(akurasi)} m). Tunggu sebentar atau dekati jendela/area terbuka, lalu geser lagi.` };
  }
  const p: Titik = [l.lat, l.lng];
  if (diDalam(p, area)) return { ok: true, jarak: 0 };
  const jarak = jarakKeArea(p, area);
  if (jarak <= Math.min(akurasi, TEPI_MAKS_M)) return { ok: true, jarak };
  return { ok: false, pesan: `Kamu berada sekitar ${Math.round(jarak)} m di luar area absensi. Absen hanya bisa di dalam area RS.` };
}

function waktuAbsen(b: { waktu?: unknown; offline?: unknown }): { t: Date; offline: boolean } {
  const sekarang = new Date();
  if (b.offline === true && typeof b.waktu === "string") {
    const t = new Date(b.waktu);
    if (!isNaN(t.getTime()) && t.getTime() <= sekarang.getTime() + 2 * 60_000 && sekarang.getTime() - t.getTime() <= OFFLINE_MAKS_JAM * 3600_000) {
      return { t: t > sekarang ? sekarang : t, offline: true };
    }
    throw new HttpError(400, "Absen yang tersimpan tanpa sinyal sudah terlalu lama. Ajukan koreksi ke pembimbing.");
  }
  return { t: sekarang, offline: false };
}

const ringkas = (a: Absen | Pengajuan | undefined | null) => (a ? JSON.parse(JSON.stringify(a)) : null);

export async function absenMasuk(user: User, b: Record<string, unknown>) {
  const ins = instalasiOf(user);
  const [peng, kode] = await Promise.all([bacaPengaturan(ins), shiftUser(ins, user.id)]);
  // Always the intern's assigned shift: whatever the phone sends (an old queued
  // check-in, or a hand-made request) cannot move the start time.
  const shift = shiftMilik(peng.shift, kode);
  if (!shift) throw new HttpError(400, "Belum ada shift aktif. Hubungi admin.");
  const { t, offline } = waktuAbsen(b);
  const lok: Lokasi = { lat: Number(b.lat), lng: Number(b.lng), akurasi: Number(b.akurasi) };
  const cek = cekLokasi(lok, peng.area);
  if (!cek.ok) throw new HttpError(422, cek.pesan);
  const sesi = sesiUntukMasuk(shift, t);
  if (!sesi.ok) throw new HttpError(422, sesi.pesan);

  const ada = await absenPada(ins, user.id, sesi.tanggal);
  if (ada?.status === "izin" || ada?.status === "sakit") throw new HttpError(409, `Hari ini tercatat ${ada.status}. Hubungi pembimbing kalau ternyata masuk.`);
  if (ada?.masuk_pada) return { row: ada, baru: false };

  const { row, baru } = await tambahMasuk(ins, {
    user_id: user.id, tanggal: sesi.tanggal, shift: shift.kode,
    jadwal_masuk: sesi.masuk.toISOString(), jadwal_pulang: sesi.pulang.toISOString(),
    masuk_pada: t.toISOString(), masuk_lat: lok.lat, masuk_lng: lok.lng, masuk_akurasi: Math.round(lok.akurasi), masuk_offline: offline,
    pulang_pada: null, pulang_lat: null, pulang_lng: null, pulang_akurasi: null, pulang_offline: false,
    terlambat_menit: sesi.terlambat, pulang_cepat_menit: 0, status: "hadir", keterangan: "", dikoreksi: false,
  });
  if (baru) await catatLog(ins, { user_id: user.id, absensi_id: row.id, pengajuan_id: null, aktor_id: user.id, aksi: "masuk", sebelum: null, sesudah: ringkas(row), alasan: offline ? "terkirim tertunda (tanpa sinyal)" : "" });
  return { row, baru };
}

export async function absenPulang(user: User, b: Record<string, unknown>) {
  const ins = instalasiOf(user);
  const peng = await bacaPengaturan(ins);
  const { t, offline } = waktuAbsen(b);
  const lok: Lokasi = { lat: Number(b.lat), lng: Number(b.lng), akurasi: Number(b.akurasi) };
  const cek = cekLokasi(lok, peng.area);
  if (!cek.ok) throw new HttpError(422, cek.pesan);

  const sesi = await sesiTerbuka(ins, user.id);
  if (!sesi) {
    // A retry of a check-out that already went through: answer with the saved row.
    if (typeof b.sesi_id === "string") {
      const r = await absenById(ins, b.sesi_id);
      if (r && r.user_id === user.id && r.pulang_pada) return { row: r, baru: false };
    }
    throw new HttpError(409, "Belum ada absen masuk yang terbuka.");
  }
  const batas = sesi.jadwal_pulang ? new Date(sesi.jadwal_pulang).getTime() + PULANG_SAMPAI_MENIT * 60_000 : Infinity;
  if (t.getTime() > batas) throw new HttpError(409, `Absen pulang untuk sesi ${sesi.tanggal} sudah lewat batas. Ajukan koreksi ke pembimbing.`);
  if (sesi.masuk_pada && t.getTime() < new Date(sesi.masuk_pada).getTime()) throw new HttpError(400, "Waktu pulang lebih awal dari waktu masuk.");
  const cepat = sesi.jadwal_pulang ? menitLewat(t, new Date(sesi.jadwal_pulang)) : 0;
  const row = await isiPulang(ins, sesi.id, {
    pulang_pada: t.toISOString(), pulang_lat: lok.lat, pulang_lng: lok.lng, pulang_akurasi: Math.round(lok.akurasi), pulang_offline: offline, pulang_cepat_menit: cepat,
  });
  if (!row) return { row: sesi, baru: false };
  await catatLog(ins, { user_id: user.id, absensi_id: row.id, pengajuan_id: null, aktor_id: user.id, aksi: "pulang", sebelum: ringkas(sesi), sesudah: ringkas(row), alasan: offline ? "terkirim tertunda (tanpa sinyal)" : "" });
  return { row, baru: true };
}

// ---------- Requests: correction / leave ----------

function cekTanggal(t: unknown): string {
  if (typeof t !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t) || isNaN(new Date(t).getTime())) throw new HttpError(400, "Tanggal tidak valid");
  return t;
}

export async function ajukan(aktor: User, b: Record<string, unknown>) {
  const staff = isStaff(aktor);
  const userId = staff && typeof b.user_id === "string" && b.user_id ? b.user_id : aktor.id;
  const magang = (await all("users")).find((u) => u.id === userId && u.peran === "magang");
  if (!magang) throw new HttpError(404, "Anak magang tidak ditemukan");
  if (!staff && magang.id !== aktor.id) throw new HttpError(403, "Tidak punya akses");
  const ins = instalasiOf(magang);
  if (aktor.peran !== "admin" && instalasiOf(aktor) !== ins) throw new HttpError(403, "Anak magang ini di instalasi lain");

  const jenis = b.jenis === "izin" || b.jenis === "sakit" ? b.jenis : b.jenis === "koreksi" ? "koreksi" : null;
  if (!jenis) throw new HttpError(400, "Jenis pengajuan tidak valid");
  const tanggal = cekTanggal(b.tanggal);
  const alasan = String(b.alasan ?? "").trim().slice(0, 500);
  if (!alasan) throw new HttpError(400, "Tulis alasannya");
  const peng = await bacaPengaturan(ins);
  let shift = "", masuk = "", pulang = "";
  if (jenis === "koreksi") {
    const s = peng.shift.find((x) => x.kode === b.shift);
    if (!s) throw new HttpError(400, "Pilih shift");
    shift = s.kode;
    masuk = isJam(b.masuk_jam) ? b.masuk_jam : "";
    pulang = isJam(b.pulang_jam) ? b.pulang_jam : "";
    if (!masuk && !pulang) throw new HttpError(400, "Isi jam masuk atau jam pulang yang benar");
  }
  // Interns may ask about the last 31 days and (for leave) up to 31 days ahead.
  const hariIni = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const selisih = (new Date(tanggal).getTime() - new Date(hariIni).getTime()) / 864e5;
  if (!staff && (selisih < -31 || selisih > (jenis === "koreksi" ? 0 : 31))) {
    throw new HttpError(400, jenis === "koreksi" ? "Koreksi hanya untuk hari ini atau 31 hari terakhir" : "Tanggal izin terlalu jauh");
  }

  const p = await tambahPengajuan(ins, {
    user_id: magang.id, tanggal, jenis, shift, masuk_jam: masuk, pulang_jam: pulang, alasan,
    status: "menunggu", diajukan_oleh: aktor.id, diputus_oleh: "", diputus_pada: null, catatan: "",
  });
  await catatLog(ins, { user_id: magang.id, absensi_id: null, pengajuan_id: p.id, aktor_id: aktor.id, aksi: `ajukan_${jenis}`, sebelum: null, sesudah: ringkas(p), alasan });
  // Mentors and admins fix records directly: their own request is approved at once (still logged).
  if (staff && b.langsung === true) return putuskan(aktor, p.id, { setuju: true, catatan: "Dicatat langsung oleh " + aktor.nama });
  return { pengajuan: p };
}

/** Builds the attendance row a correction asks for. */
function barisKoreksi(p: Pengajuan, s: Shift, lama: Absen | undefined): Omit<Absen, "id" | "dibuat_pada" | "diubah_pada" | "instalasi"> {
  const j = jadwalSesi(s, p.tanggal);
  const masukT = p.masuk_jam ? waktuWib(p.tanggal, p.masuk_jam) : lama?.masuk_pada ? new Date(lama.masuk_pada) : null;
  let pulangT: Date | null = lama?.pulang_pada ? new Date(lama.pulang_pada) : null;
  if (p.pulang_jam) {
    pulangT = waktuWib(p.tanggal, p.pulang_jam);
    // Night shift: a check-out time earlier than check-in falls on the next morning.
    if (masukT && pulangT <= masukT) pulangT = new Date(pulangT.getTime() + 864e5);
  }
  return {
    user_id: p.user_id, tanggal: p.tanggal, shift: s.kode,
    jadwal_masuk: j.masuk.toISOString(), jadwal_pulang: j.pulang.toISOString(),
    masuk_pada: masukT?.toISOString() ?? null,
    masuk_lat: p.masuk_jam ? null : lama?.masuk_lat ?? null, masuk_lng: p.masuk_jam ? null : lama?.masuk_lng ?? null,
    masuk_akurasi: p.masuk_jam ? null : lama?.masuk_akurasi ?? null, masuk_offline: p.masuk_jam ? false : lama?.masuk_offline ?? false,
    pulang_pada: pulangT?.toISOString() ?? null,
    pulang_lat: p.pulang_jam ? null : lama?.pulang_lat ?? null, pulang_lng: p.pulang_jam ? null : lama?.pulang_lng ?? null,
    pulang_akurasi: p.pulang_jam ? null : lama?.pulang_akurasi ?? null, pulang_offline: p.pulang_jam ? false : lama?.pulang_offline ?? false,
    terlambat_menit: masukT ? menitLewat(j.masuk, masukT) : 0,
    pulang_cepat_menit: pulangT ? menitLewat(pulangT, j.pulang) : 0,
    status: "hadir", keterangan: `Koreksi: ${p.alasan}`.slice(0, 500), dikoreksi: true,
  };
}

export async function putuskan(aktor: User, id: string, b: { setuju?: unknown; catatan?: unknown }) {
  if (!isStaff(aktor)) throw new HttpError(403, "Hanya pembimbing atau admin");
  const p = await pengajuanById(null, id);
  if (!p) throw new HttpError(404, "Pengajuan tidak ditemukan");
  const ins = p.instalasi;
  if (aktor.peran !== "admin" && instalasiOf(aktor) !== ins) throw new HttpError(403, "Pengajuan ini dari instalasi lain");
  if (p.status !== "menunggu") throw new HttpError(409, "Pengajuan ini sudah diputuskan");
  const setuju = b.setuju === true;
  const catatan = String(b.catatan ?? "").trim().slice(0, 300);
  const keputusan = await putuskanPengajuan(ins, id, { status: setuju ? "disetujui" : "ditolak", diputus_oleh: aktor.id, diputus_pada: new Date().toISOString(), catatan });
  if (!keputusan) throw new HttpError(409, "Pengajuan ini baru saja diputuskan orang lain");
  await catatLog(ins, { user_id: p.user_id, absensi_id: null, pengajuan_id: id, aktor_id: aktor.id, aksi: setuju ? "setujui" : "tolak", sebelum: ringkas(p), sesudah: ringkas(keputusan), alasan: catatan });
  if (!setuju) return { pengajuan: keputusan };

  const lama = await absenPada(ins, p.user_id, p.tanggal);
  let baru: Absen;
  if (p.jenis === "koreksi") {
    const peng = await bacaPengaturan(ins);
    const s = peng.shift.find((x) => x.kode === p.shift);
    if (!s) throw new HttpError(400, "Shift pada pengajuan sudah tidak ada");
    baru = await tulisAbsen(ins, barisKoreksi(p, s, lama));
  } else {
    baru = await tulisAbsen(ins, {
      user_id: p.user_id, tanggal: p.tanggal, shift: lama?.shift ?? "", jadwal_masuk: lama?.jadwal_masuk ?? null, jadwal_pulang: lama?.jadwal_pulang ?? null,
      masuk_pada: null, masuk_lat: null, masuk_lng: null, masuk_akurasi: null, masuk_offline: false,
      pulang_pada: null, pulang_lat: null, pulang_lng: null, pulang_akurasi: null, pulang_offline: false,
      terlambat_menit: 0, pulang_cepat_menit: 0, status: p.jenis, keterangan: p.alasan, dikoreksi: true,
    });
  }
  await catatLog(ins, { user_id: p.user_id, absensi_id: baru.id, pengajuan_id: id, aktor_id: aktor.id, aksi: `terapkan_${p.jenis}`, sebelum: ringkas(lama), sesudah: ringkas(baru), alasan: p.alasan });
  return { pengajuan: keputusan, absen: baru };
}

/** Working-day check for recaps: weekdays per Admin settings, inside the internship dates. */
export async function aturanHariKerja(ins: string) {
  const [s, peng] = await Promise.all([getSettings(), bacaPengaturan(ins)]);
  // Per-installation working days (e.g. 7 for wards with shifts), else the app-wide setting.
  const n = peng.hari_kerja ?? (s.hari_kerja === "5" ? 5 : 6);
  return (tanggal: string, u?: Pick<User, "tgl_mulai" | "tgl_selesai">) => {
    if (urutanHari(tanggal) >= n) return false;
    if (u?.tgl_mulai && tanggal < u.tgl_mulai) return false;
    if (u?.tgl_selesai && tanggal > u.tgl_selesai) return false;
    return true;
  };
}

/** Props for the Beranda card (null when attendance is not switched on). */
export async function dataKartuAbsen(user: User) {
  if (!absensiSiap()) return null;
  const sekarang = new Date();
  const ins = instalasiOf(user);
  const [peng, terbuka, kode] = await Promise.all([bacaPengaturan(ins), sesiTerbuka(ins, user.id), shiftUser(ins, user.id)]);
  const milik = shiftMilik(peng.shift, kode);
  const hariIni = new Date(sekarang.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  const rowHariIni = await absenPada(ins, user.id, hariIni);
  // A session left open past its check-out window is "forgot to check out": not offered for check-out.
  const masihBuka = terbuka && terbuka.jadwal_pulang && sekarang.getTime() <= new Date(terbuka.jadwal_pulang).getTime() + PULANG_SAMPAI_MENIT * 60_000 ? terbuka : null;
  const pick = (a: Absen | null | undefined) =>
    a ? { id: a.id, tanggal: a.tanggal, shift: a.shift, masuk_pada: a.masuk_pada, pulang_pada: a.pulang_pada, jadwal_masuk: a.jadwal_masuk, jadwal_pulang: a.jadwal_pulang, terlambat_menit: a.terlambat_menit, pulang_cepat_menit: a.pulang_cepat_menit } : null;
  const keterangan =
    rowHariIni?.status === "izin" ? "Hari ini tercatat izin." : rowHariIni?.status === "sakit" ? "Hari ini tercatat sakit. Semoga lekas sembuh!" : undefined;
  return {
    // Only the intern's own shift is shown.
    shifts: milik ? [{ kode: milik.kode, nama: milik.nama, masuk: milik.masuk, pulang: milik.pulang }] : [],
    saran: milik?.kode ?? "",
    sesi: pick(masihBuka),
    selesai: !masihBuka && rowHariIni?.pulang_pada ? pick(rowHariIni) : null,
    lupaPulang: terbuka && !masihBuka ? terbuka.tanggal : null,
    keterangan,
  };
}

export type HariRekap = { tanggal: string; status: StatusHari; row?: Absen };

/** Day-by-day attendance for several interns over a date range. */
export async function rekapPeriode(ins: string, semua: User[], dari: string, sampai: string) {
  const users = semua.filter((u) => instalasiOf(u) === ins);
  const [rows, kerja] = await Promise.all([absenBanyak(ins, users.map((u) => u.id), dari, sampai), aturanHariKerja(ins)]);
  const sekarang = new Date();
  const hariIni = new Date(sekarang.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  const days = hariAntara(dari, sampai);
  const per = new Map<string, Absen>();
  for (const r of rows) per.set(`${r.user_id}|${r.tanggal}`, r);
  return users.map((u) => {
    const hari: HariRekap[] = days.map((d) => {
      const row = per.get(`${u.id}|${d}`);
      return { tanggal: d, row, status: statusHari(row, d, { hariIni, sekarang, kerja: kerja(d, u) }) };
    });
    return { user: u, hari, jumlah: hitung(hari) };
  });
}

/** Mentor/admin assigns an intern's shift. Mentors only within their own installation. */
export async function aturShift(aktor: User, b: Record<string, unknown>) {
  if (!isStaff(aktor)) throw new HttpError(403, "Tidak punya akses");
  const users = await all("users");
  const magang = users.find((u) => u.id === b.user_id && u.peran === "magang");
  if (!magang) throw new HttpError(404, "Anak magang tidak ditemukan");
  const ins = instalasiOf(magang);
  if (aktor.peran !== "admin" && instalasiOf(aktor) !== ins) throw new HttpError(403, "Bukan instalasi Anda");
  const peng = await bacaPengaturan(ins);
  const baru = peng.shift.find((s) => s.kode === b.shift && s.aktif);
  if (!baru) throw new HttpError(400, "Shift tidak dikenal");
  const lama = await shiftUser(ins, magang.id);
  if (lama === baru.kode) return { shift: baru.kode };
  await aturShiftUser(ins, magang.id, baru.kode, aktor.id);
  await catatLog(ins, { user_id: magang.id, absensi_id: null, pengajuan_id: null, aktor_id: aktor.id, aksi: "ubah_shift", sebelum: { shift: lama ?? null }, sesudah: { shift: baru.kode }, alasan: "" });
  return { shift: baru.kode };
}
