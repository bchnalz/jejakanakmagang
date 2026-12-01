import "server-only";
// Demo mode (JAM_DEMO=1): in-memory data, no Google account needed.
// Only for local previews; refuses to run on Vercel.
import { addDays, mondayOf, today } from "./week";

export const DEMO = process.env.JAM_DEMO === "1" && !process.env.VERCEL;

type Store = Record<string, Record<string, string>[]>;
const g = globalThis as unknown as { __jamDemo?: Store };

function seed(): Store {
  const mon = mondayOf(today());
  const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();
  const k = (id: string, d: number, a: string, b: string, kat: string, u: string, ruangan = "") => ({
    id, user_id: "u-budi", tanggal: addDays(mon, d), jam_mulai: a, jam_selesai: b, uraian: u, kategori: kat, dibuat_pada: ago(100), diubah_pada: ago(100), ruangan,
  });
  return {
    users: [
      { id: "u-admin", email: "admin@demo.id", nama: "Natagassa", peran: "admin", pembimbing_id: "", sekolah: "", jurusan: "", tgl_mulai: "", tgl_selesai: "", status: "aktif", foto_url: "", didaftar_pada: ago(9000), disetujui_oleh: "otomatis", disetujui_pada: ago(9000) },
      { id: "u-rina", email: "rina@demo.id", nama: "Rina Pembimbing", peran: "pembimbing", pembimbing_id: "", sekolah: "", jurusan: "", tgl_mulai: "", tgl_selesai: "", status: "aktif", foto_url: "", didaftar_pada: ago(8000), disetujui_oleh: "admin@demo.id", disetujui_pada: ago(8000) },
      { id: "u-budi", email: "budi@demo.id", nama: "Budi Santoso", peran: "magang", pembimbing_id: "u-rina", sekolah: "SMK Negeri 1 Yogyakarta", jurusan: "Desain Komunikasi Visual", tgl_mulai: addDays(mon, -21), tgl_selesai: addDays(mon, 70), status: "aktif", foto_url: "", didaftar_pada: ago(7000), disetujui_oleh: "admin@demo.id", disetujui_pada: ago(7000) },
      { id: "u-sari", email: "sari@demo.id", nama: "Sari Wulandari", peran: "magang", pembimbing_id: "u-rina", sekolah: "SMK Negeri 2 Sleman", jurusan: "Multimedia", tgl_mulai: addDays(mon, -14), tgl_selesai: addDays(mon, 70), status: "aktif", foto_url: "", didaftar_pada: ago(6000), disetujui_oleh: "admin@demo.id", disetujui_pada: ago(6000) },
      { id: "u-dimas", email: "dimas@demo.id", nama: "Dimas Pratama", peran: "magang", pembimbing_id: "", sekolah: "SMK Muhammadiyah 3", jurusan: "RPL", tgl_mulai: today(), tgl_selesai: "", status: "menunggu", foto_url: "", didaftar_pada: ago(30), disetujui_oleh: "", disetujui_pada: "" },
    ],
    kegiatan: [
      k("k1", 0, "08:00", "10:00", "Rapat", "Briefing pagi bersama tim kreatif membahas jadwal konten minggu ini dan pembagian tugas desain.", "Ruang Rapat Lt. 2"),
      k("k2", 0, "10:30", "15:00", "Praktik", "Membuat 3 desain feed Instagram untuk promo akhir tahun menggunakan Figma. Revisi warna sesuai brand guideline, lalu ekspor ke ukuran 1080×1350.", "Divisi Kreatif"),
      k("k3", 1, "08:00", "16:00", "Lapangan", "Ikut sesi foto produk di studio: membantu menata properti, mengatur lighting, dan mencatat nama file setiap foto.", "Studio Foto"),
      k("k4", 3, "09:00", "12:00", "Belajar", "Belajar dasar motion graphic di After Effects bersama mentor."),
    ],
    foto: [
      { id: "f1", kegiatan_id: "k2", user_id: "u-budi", drive_file_id: "demo", keterangan: "", urutan: "1", dibuat_pada: ago(90) },
      { id: "f2", kegiatan_id: "k2", user_id: "u-budi", drive_file_id: "demo", keterangan: "", urutan: "2", dibuat_pada: ago(90) },
      { id: "f3", kegiatan_id: "k3", user_id: "u-budi", drive_file_id: "demo", keterangan: "Persiapan studio", urutan: "1", dibuat_pada: ago(90) },
    ],
    chat: [
      { id: "c1", user_id: "u-rina", tipe: "teks", isi: "Selamat pagi semua! Jangan lupa isi kegiatan hari ini ya 🙌", stiker_id: "", dikirim_pada: ago(120) },
      { id: "c2", user_id: "u-sari", tipe: "teks", isi: "Siap bu!", stiker_id: "", dikirim_pada: ago(110) },
      { id: "c3", user_id: "u-budi", tipe: "stiker", isi: "", stiker_id: "s1", dikirim_pada: ago(100) },
      { id: "c4", user_id: "u-budi", tipe: "teks", isi: "Bu, laporan minggu ini sudah saya cetak, besok saya bawa bukunya.", stiker_id: "", dikirim_pada: ago(20) },
    ],
    stiker: [
      { id: "s1", nama: "semangat", drive_file_id: "demo-stiker", urutan: "1", aktif: "ya" },
      { id: "s2", nama: "oke", drive_file_id: "demo-stiker", urutan: "2", aktif: "ya" },
    ],
    notif: [],
    karya: [
      { id: "p1", user_id: "u-budi", judul: "Panduan warna brand untuk feed Instagram", jenis: "gambar", kategori: "Desain", angkatan: "2026", ringkasan: "Cara memilih dan memakai palet brand supaya feed rapi dan konsisten.", isi: "Waktu magang di divisi kreatif, saya belajar bahwa feed yang rapi dimulai dari palet yang konsisten.\n\n1. Ambil warna utama dari logo.\n2. Pilih satu warna aksen untuk tombol dan sorotan.\n3. Simpan kode warnanya di Figma sebagai style.\n\nContoh palet yang saya pakai ada di gambar. Referensi: https://www.figma.com/best-practices/", youtube_id: "", status: "terbit", catatan_tinjau: "", ditinjau_oleh: "u-rina", ditinjau_pada: ago(300), persetujuan_pada: ago(400), dibuat_pada: ago(400), diubah_pada: ago(400), izin_publik: "ya", tampil_publik: "ya", publik_oleh: "u-admin", publik_pada: ago(300) },
      { id: "p2", user_id: "u-sari", judul: "Tutorial dasar motion graphic di After Effects", jenis: "video", kategori: "Tutorial", angkatan: "2026", ringkasan: "Video 8 menit: keyframe, easing, dan ekspor untuk Reels.", isi: "Video ini saya buat untuk adik-adik magang berikutnya yang baru pertama kali memakai After Effects.", youtube_id: "aqz-KE-bpKQ", status: "terbit", catatan_tinjau: "", ditinjau_oleh: "u-admin", ditinjau_pada: ago(200), persetujuan_pada: ago(250), dibuat_pada: ago(250), diubah_pada: ago(250) },
      { id: "p3", user_id: "u-sari", judul: "Catatan: 10 hal yang saya pelajari di minggu pertama", jenis: "tulisan", kategori: "Tulisan", angkatan: "2025", ringkasan: "Tips sederhana untuk hari-hari pertama magang di studio.", isi: "Datang 10 menit lebih awal.\n\nSelalu bawa buku catatan kecil.\n\nJangan ragu bertanya, pembimbing lebih senang ditanya daripada melihat kita salah.", youtube_id: "", status: "terbit", catatan_tinjau: "", ditinjau_oleh: "u-rina", ditinjau_pada: ago(5000), persetujuan_pada: ago(5100), dibuat_pada: ago(5100), diubah_pada: ago(5100), izin_publik: "ya", tampil_publik: "", publik_oleh: "", publik_pada: "" },
      { id: "p4", user_id: "u-budi", judul: "Foto produk dengan cahaya jendela", jenis: "gambar", kategori: "Foto", angkatan: "2026", ringkasan: "Hasil sesi foto produk tanpa lampu studio.", isi: "", youtube_id: "", status: "menunggu", catatan_tinjau: "", ditinjau_oleh: "", ditinjau_pada: "", persetujuan_pada: ago(40), dibuat_pada: ago(40), diubah_pada: ago(40) },
    ],
    karya_gambar: [
      { id: "g1", karya_id: "p1", user_id: "u-budi", drive_file_id: "demo", urutan: "1", dibuat_pada: ago(400) },
      { id: "g2", karya_id: "p1", user_id: "u-budi", drive_file_id: "demo", urutan: "2", dibuat_pada: ago(400) },
      { id: "g3", karya_id: "p4", user_id: "u-budi", drive_file_id: "demo", urutan: "1", dibuat_pada: ago(40) },
    ],
    pengaturan: [{ kunci: "nama_instansi", nilai: "Studio Natagassa Creative" }],
    catatan: [
      { id: "n1", magang_id: "u-budi", tanggal: addDays(mon, 0), penulis_id: "u-rina", jenis: "dibaca", isi: "", dibuat_pada: ago(60) },
      { id: "n2", magang_id: "u-budi", tanggal: addDays(mon, 0), penulis_id: "u-rina", jenis: "catatan", isi: "Desain feed-nya rapi. Besok coba siapkan juga versi Story 1080×1920 ya.", dibuat_pada: ago(55) },
    ],
  };
}

export function demoStore(): Store {
  if (!g.__jamDemo) g.__jamDemo = seed();
  return g.__jamDemo;
}

export function demoImage(fileId: string): { data: Buffer; mimeType: string } {
  const svg =
    fileId === "demo-stiker"
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#f98e6e"/><circle cx="44" cy="50" r="7" fill="#0f4953"/><circle cx="76" cy="50" r="7" fill="#0f4953"/><path d="M38 72q22 22 44 0" stroke="#0f4953" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#cbf5ef"/><circle cx="300" cy="80" r="36" fill="#f98e6e"/><path d="M0 300 140 130l90 100 60-50 110 120z" fill="#0f4953"/></svg>`;
  return { data: Buffer.from(svg), mimeType: "image/svg+xml" };
}
