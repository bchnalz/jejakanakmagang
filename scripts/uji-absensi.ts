// Checks of the lateness rules (no tolerance) for every shift, including the night shift.
// Run: npx tsx scripts/uji-absensi.ts
import { SHIFT_AWAL, jadwalSesi, rapikanShift, sesiUntukMasuk, shiftMilik, teksJam, type Shift } from "../lib/absensi/jadwal";
let gagal = 0;
const cek = (nama: string, ok: boolean, info: unknown = "") => { console.log(`${ok ? "OK  " : "GAGAL"} ${nama}`, ok ? "" : info); if (!ok) gagal++; };
const S = (k: string) => SHIFT_AWAL.find((s) => s.kode === k) as Shift;
const t = (s: string) => new Date(s + "+07:00");
const telat = (k: string, w: string) => { const r = sesiUntukMasuk(S(k), t(w)); return r.ok ? r.terlambat : r.pesan; };
// Bug report: check-in 11.00 on an intern with no assigned shift -> Normal, 240 min late
cek("tanpa penugasan = Normal", shiftMilik(SHIFT_AWAL, undefined)?.kode === "normal");
cek("11.00 Normal terlambat 240", telat(shiftMilik(SHIFT_AWAL, undefined)!.kode, "2026-12-03T11:00:00") === 240, telat("normal", "2026-12-03T11:00:00"));
cek("Normal 07.00.00 tepat", telat("normal", "2026-12-03T07:00:00") === 0);
cek("Normal 07.00.01 = 1 menit", telat("normal", "2026-12-03T07:00:01") === 1);
cek("Normal 06.30 tepat", telat("normal", "2026-12-03T06:30:00") === 0);
cek("Normal 03.59 belum buka", typeof telat("normal", "2026-12-03T03:59:00") === "string");
cek("Normal 14.20 sudah selesai", typeof telat("normal", "2026-12-03T14:20:00") === "string");
cek("Pagi 07.05 = 5", telat("pagi", "2026-12-03T07:05:00") === 5);
cek("Sore 13.50 tepat", telat("sore", "2026-12-03T13:50:00") === 0);
cek("Sore 14.31 = 31", telat("sore", "2026-12-03T14:31:00") === 31);
cek("Malam 20.55 tepat", telat("malam", "2026-12-03T20:55:00") === 0);
cek("Malam 21.10 = 10", telat("malam", "2026-12-03T21:10:00") === 10);
const r = sesiUntukMasuk(S("malam"), t("2026-12-04T00:30:00"));
cek("Malam 00.30 = sesi tgl 3, 210 menit", r.ok && r.tanggal === "2026-12-03" && r.terlambat === 210, r);
cek("ditugaskan Sore dipakai", shiftMilik(SHIFT_AWAL, "sore")?.kode === "sore");
cek("shift nonaktif -> Normal", shiftMilik(SHIFT_AWAL.map((s) => s.kode === "sore" ? { ...s, aktif: false } : s), "sore")?.kode === "normal");
// Normal per weekday: Senin–Kamis 07.00–14.15, Jumat 07.30–11.30, Sabtu 07.00–12.30 (2026-12-03 = Kamis).
const wib = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(11, 16);
const jad = (tgl: string) => { const j = jadwalSesi(S("normal"), tgl); return `${wib(j.masuk)}-${wib(j.pulang)}`; };
cek("Kamis 07:00-14:15", jad("2026-12-03") === "07:00-14:15", jad("2026-12-03"));
cek("Jumat 07:30-11:30", jad("2026-12-04") === "07:30-11:30", jad("2026-12-04"));
cek("Sabtu 07:00-12:30", jad("2026-12-05") === "07:00-12:30", jad("2026-12-05"));
cek("Minggu ikut jam biasa", jad("2026-12-06") === "07:00-14:15", jad("2026-12-06"));
cek("Senin 07:00-14:15", jad("2026-12-07") === "07:00-14:15");
cek("Jumat 07.25 tepat", telat("normal", "2026-12-04T07:25:00") === 0);
cek("Jumat 07.30.01 = 1", telat("normal", "2026-12-04T07:30:01") === 1);
cek("Jumat 07.10 tepat (bukan terlambat 10)", telat("normal", "2026-12-04T07:10:00") === 0);
cek("Jumat 11.40 sudah selesai", typeof telat("normal", "2026-12-04T11:40:00") === "string");
cek("Sabtu 07.05 = 5", telat("normal", "2026-12-05T07:05:00") === 5);
cek("Sabtu 12.00 masih bisa masuk (terlambat 300)", telat("normal", "2026-12-05T12:00:00") === 300);
cek("label", teksJam(S("normal")) === "07.00–14.15 · Jum 07.30–11.30 · Sab 07.00–12.30", teksJam(S("normal")));
const rp = rapikanShift([{ kode: "normal", nama: "Normal", masuk: "07:00", pulang: "14:15", hari: { "4": { masuk: "07:30", pulang: "11:30" }, "9": { masuk: "07:00", pulang: "08:00" }, "5": { masuk: "x", pulang: "12:30" } } }]);
cek("rapikanShift simpan hari valid saja", JSON.stringify(rp?.[0].hari) === JSON.stringify({ "4": { masuk: "07:30", pulang: "11:30" } }), rp?.[0].hari);
process.exit(gagal ? 1 : 0);
