import "server-only";
import { all, getSettings, setSetting, type Kegiatan, type User } from "./db";
import { pushToUsers } from "./push";
import { mauNotif } from "./notif";
import { addDays, hari, mondayOf, rentang, today, weekDays } from "./week";

const TZ = "Asia/Jakarta";

/** Hours (WIB) the scheduler visits; vercel.json has one daily cron per hour in this range. */
export const JAM_PILIHAN = Array.from({ length: 15 }, (_, i) => String(7 + i)); // 07 … 21
const JAM_RINGKASAN = 8; // Monday, from 08:00 WIB

// Markers in the pengaturan tab so each message goes out once, even if a cron
// fires twice. They start with "_" and are not admin settings.
const KUNCI_PENGINGAT = "_pengingat_terkirim"; // date
const KUNCI_RINGKASAN = "_ringkasan_terkirim"; // Monday of the week summarised

export function jamSekarang(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(d));
}

function jumlahHariKerja(s: { hari_kerja: string }) {
  return s.hari_kerja === "5" ? 5 : 6;
}

export function hariKerja(tanggal: string, n: number): boolean {
  return weekDays(mondayOf(tanggal), n).includes(tanggal);
}

/** Interns in their internship period on that date (an empty start/end date counts as open). */
function aktifPada(m: User, tanggal: string) {
  return (!m.tgl_mulai || m.tgl_mulai <= tanggal) && (!m.tgl_selesai || m.tgl_selesai >= tanggal);
}

async function magangAktif(): Promise<User[]> {
  return (await all("users", true)).filter((u) => u.peran === "magang" && u.status === "aktif");
}

/** Interns who should get today's reminder: working day, in period, nothing logged, not switched off. */
export async function belumIsi(tanggal: string): Promise<User[]> {
  const [magang, kegiatan] = await Promise.all([magangAktif(), all("kegiatan", true)]);
  const sudah = new Set(kegiatan.filter((k) => k.tanggal === tanggal).map((k) => k.user_id));
  return magang.filter((m) => aktifPada(m, tanggal) && !sudah.has(m.id));
}

export type RekapMagang = { m: User; hari: string[]; terisi: number; kosong: string[] };

/** Per intern: which working days of the week were filled. Only days inside their period count. */
export function rekapMinggu(magang: User[], kegiatan: Kegiatan[], monday: string, n: number, sampai?: string): RekapMagang[] {
  const days = weekDays(monday, n).filter((d) => !sampai || d <= sampai);
  return magang
    .map((m) => {
      const hariAktif = days.filter((d) => aktifPada(m, d));
      const isi = new Set(kegiatan.filter((k) => k.user_id === m.id).map((k) => k.tanggal));
      const kosong = hariAktif.filter((d) => !isi.has(d));
      return { m, hari: hariAktif, terisi: hariAktif.length - kosong.length, kosong };
    })
    .filter((r) => r.hari.length > 0)
    .sort((a, b) => b.kosong.length - a.kosong.length || a.m.nama.localeCompare(b.m.nama));
}

/** Which interns a staff member's summary covers: their own, or everyone for an admin without any. */
export function bimbinganUntuk(staf: User, magang: User[]): User[] {
  const milik = magang.filter((m) => m.pembimbing_id === staf.id);
  if (milik.length) return milik;
  return staf.peran === "admin" ? magang : [];
}

export function teksRingkasan(rekap: RekapMagang[]): string {
  const kurang = rekap.filter((r) => r.kosong.length);
  if (!kurang.length) return `Semua ${rekap.length} anak magang mengisi kegiatan lengkap. Mantap!`;
  const daftar = kurang.map((r) => `${r.m.nama.split(" ")[0]} (${r.kosong.length} hari kosong)`).join(", ");
  return `${rekap.length - kurang.length} dari ${rekap.length} lengkap. Belum lengkap: ${daftar}`.slice(0, 180);
}

async function penanda(): Promise<Record<string, string>> {
  const rows = await all("pengaturan", true);
  return Object.fromEntries(rows.map((r) => [r.kunci, r.nilai]));
}

export type HasilCron = { jam: number; tanggal: string; pengingat: string; ringkasan: string };

/**
 * One scheduler visit. Safe to call many times a day: each message is claimed in
 * the sheet before sending, so a repeated or overlapping visit sends nothing twice.
 */
export async function jalankan(now = new Date()): Promise<HasilCron> {
  const tanggal = today();
  const jam = jamSekarang(now);
  const s = await getSettings();
  const tanda = await penanda();
  const n = jumlahHariKerja(s);
  const out: HasilCron = { jam, tanggal, pengingat: "-", ringkasan: "-" };

  // Weekly summary for mentors: Monday morning, about the week before.
  const senin = mondayOf(tanggal);
  const mingguLalu = addDays(senin, -7);
  if (s.ringkasan_mingguan !== "ya") out.ringkasan = "mati";
  else if (tanggal !== senin || jam < JAM_RINGKASAN) out.ringkasan = "belum waktunya";
  else if (tanda[KUNCI_RINGKASAN] === mingguLalu) out.ringkasan = "sudah terkirim";
  else {
    await setSetting(KUNCI_RINGKASAN, mingguLalu);
    const [users, kegiatan] = await Promise.all([all("users", true), all("kegiatan", true)]);
    const magang = users.filter((u) => u.peran === "magang" && u.status === "aktif");
    const staf = users.filter((u) => (u.peran === "pembimbing" || u.peran === "admin") && u.status === "aktif" && mauNotif(u, "ringkasan"));
    let terkirim = 0;
    for (const p of staf) {
      const rekap = rekapMinggu(bimbinganUntuk(p, magang), kegiatan, mingguLalu, n);
      if (!rekap.length) continue;
      await pushToUsers(
        { title: `Ringkasan minggu lalu · ${rentang(mingguLalu, n)}`, body: teksRingkasan(rekap), url: "/pantau#ringkasan", tag: `ringkasan-${mingguLalu}` },
        [p.id],
      );
      terkirim++;
    }
    out.ringkasan = `terkirim ke ${terkirim} pembimbing/admin`;
  }

  // Daily reminder for interns who have not logged today.
  const jamSetel = Number(s.jam_pengingat);
  if (!s.jam_pengingat || !JAM_PILIHAN.includes(s.jam_pengingat)) out.pengingat = "mati";
  else if (!hariKerja(tanggal, n)) out.pengingat = "bukan hari kerja";
  else if (jam < jamSetel || jam > 21) out.pengingat = "belum waktunya";
  else if (tanda[KUNCI_PENGINGAT] === tanggal) out.pengingat = "sudah terkirim";
  else {
    await setSetting(KUNCI_PENGINGAT, tanggal);
    const target = (await belumIsi(tanggal)).filter((m) => mauNotif(m, "pengingat"));
    if (target.length) {
      await pushToUsers(
        {
          title: "Jangan lupa isi kegiatan hari ini 📝",
          body: `Kegiatan ${hari(tanggal)} belum diisi. Catat sekarang selagi masih ingat, lengkap dengan fotonya.`,
          url: `/kegiatan/baru?tanggal=${tanggal}`,
          tag: `pengingat-${tanggal}`,
        },
        target.map((m) => m.id),
      );
    }
    out.pengingat = `terkirim ke ${target.length} anak magang`;
  }
  return out;
}

/** For the admin card: when the last reminder and summary went out. */
export async function statusTerakhir() {
  const t = await penanda();
  return { pengingat: t[KUNCI_PENGINGAT] ?? "", ringkasan: t[KUNCI_RINGKASAN] ?? "" };
}
