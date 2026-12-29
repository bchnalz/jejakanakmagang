// "Apa yang baru": notes shown once after the app updates.
//
// To announce a release, add an entry at the TOP of this list before you deploy:
//   - id: unique, newest first. Use the release date ("2026-12-15"); add a letter
//     for a second release the same day ("2026-12-15b").
//   - judul: one short headline.
//   - poin: a few plain-Indonesian sentences, written for interns and mentors,
//     not for developers. Say what they can now do or what feels different.
// Every deploy shows "Versi baru tersedia"; this note appears after the refresh
// only when there is an entry the person has not seen yet. Deploys without a
// new entry (small fixes) update silently.
export type Rilis = { id: string; tanggal: string; judul: string; poin: string[] };

export const CHANGELOG: Rilis[] = [
  {
    id: "2026-12-29",
    tanggal: "29 Desember 2026",
    judul: "Peringatan uraian yang mirip laporan teman",
    poin: [
      "Saat menyimpan kegiatan, JAM memeriksa apakah uraiannya sama atau sangat mirip dengan laporan anak magang lain. Kalau ya, muncul peringatan dan kamu bisa memilih mengubahnya dulu atau tetap menyimpan.",
      "Tulis laporan dengan kata-katamu sendiri: apa yang kamu kerjakan, alatnya, dan hasilnya.",
      "Untuk pembimbing: kegiatan yang mirip laporan anak lain diberi tanda di Pantau, lengkap dengan siapa yang menulis lebih dulu.",
    ],
  },
  {
    id: "2026-12-28",
    tanggal: "28 Desember 2026",
    judul: "Simpan kegiatan yang diubah lebih andal",
    poin: [
      "Mengubah kegiatan yang baru dibuat tidak lagi bisa dianggap \"sudah dihapus\" oleh server.",
      "Kalau kegiatan memang tidak ditemukan, pesannya kini menjelaskan bahwa tulisan dan fotomu masih aman di HP, dan cara menyimpannya sebagai kegiatan baru dari Beranda.",
    ],
  },
  {
    id: "2026-12-11",
    tanggal: "11 Desember 2026",
    judul: "Laporan cetak baru: kertas Legal, lebih ringkas",
    poin: [
      "Laporan kegiatan sekarang dicetak di kertas Legal dengan margin tipis. Kegiatan disusun per hari tanpa tabel, jadi lebih padat dan tetap mudah dibaca.",
      "Semua foto minggu itu dikumpulkan jadi satu halaman kolase, lengkap dengan hari, ruangan, dan keterangannya.",
      "Ada kotak tanda tangan Instruktur di kiri (nama ditulis tangan) dan Pembimbing di kanan, juga di cetak absensi.",
    ],
  },
  {
    id: "2026-12-10b",
    tanggal: "10 Desember 2026",
    judul: "Pengingat jam pulang",
    poin: [
      "Saat jam pulang shift-mu tiba dan kamu belum geser Pulang, JAM mengirim notifikasi. Di Android HP ikut bergetar.",
      "Jam pulang mengikuti jadwal hari itu, termasuk Jumat 11.30 dan Sabtu 12.30.",
      "Tidak mau diingatkan? Matikan di Profil › Notifikasi.",
    ],
  },
  {
    id: "2026-12-10",
    tanggal: "10 Desember 2026",
    judul: "Simpan foto lebih tahan gangguan",
    poin: [
      "Kalau Google Drive sedang sibuk sebentar, JAM mencoba lagi sendiri sebelum menyerah, jadi foto lebih jarang gagal tersimpan.",
      "Kalau foto tetap belum terkirim, Beranda sekarang menulis alasannya dengan jelas, bukan hanya \"server sibuk\". Fotomu tetap aman di HP dan dikirim otomatis.",
    ],
  },
  {
    id: "2026-12-04",
    tanggal: "4 Desember 2026",
    judul: "Jam shift Normal hari Jumat dan Sabtu",
    poin: [
      "Shift Normal sekarang mengikuti jam per hari: Senin sampai Kamis 07.00 sampai 14.15, Jumat 07.30 sampai 11.30, Sabtu 07.00 sampai 12.30.",
      "Terlambat dan pulang lebih awal dihitung dari jam hari itu. Kartu absensi menampilkan jam hari ini.",
    ],
  },
  {
    id: "2026-12-03c",
    tanggal: "3 Desember 2026",
    judul: "Shift absensi sesuai jadwalmu",
    poin: [
      "Kartu absensi sekarang hanya menampilkan shift yang ditetapkan untukmu. Kalau belum diatur, shiftmu Normal (07.00 sampai 14.15).",
      "Terlambat selalu dihitung dari jam masuk shiftmu. Lewat satu menit tetap tercatat terlambat.",
      "Pembimbing dan admin bisa mengganti shift anak magang di halaman absensi anak tersebut.",
    ],
  },
  {
    id: "2026-12-03b",
    tanggal: "3 Desember 2026",
    judul: "Absensi punya tab sendiri",
    poin: [
      "Absensi sekarang punya tab sendiri di bawah layar. Geser Masuk dan Pulang ada di sana.",
      "Di bawah kartu hari ini ada tujuh bulatan untuk minggu ini. Hijau berarti tepat waktu, kuning berarti terlambat, dan abu-abu gelap berarti tidak ada absensi. Ketuk bulatannya untuk melihat log lengkap minggu ini.",
      "Pembimbing dan admin langsung dibawa ke Pantau, tanpa formulir kegiatan.",
      "Bagian atas aplikasi di HP sekarang lebih berwarna.",
    ],
  },
  {
    id: "2026-12-03",
    tanggal: "3 Desember 2026",
    judul: "Absensi dengan geser Masuk dan Pulang",
    poin: [
      "Di Beranda ada kartu Absensi. Pilih shift, lalu geser \"Geser untuk Masuk\" saat datang dan \"Geser untuk Pulang\" saat selesai. Lokasimu dicek harus di dalam area RS.",
      "Jam masuk tidak ada toleransi: lewat satu menit tercatat terlambat. Shift malam yang lewat tengah malam tetap dihitung satu sesi.",
      "Kalau tidak ada sinyal, absen disimpan di HP dengan jam saat digeser, lalu terkirim sendiri begitu online.",
      "Lupa absen pulang, izin, atau sakit? Ketuk \"Riwayat & pengajuan\". Pembimbing atau admin yang menyetujui, dan semua perubahan tercatat.",
      "Pembimbing dan admin bisa melihat rekap harian, mingguan, dan bulanan di Pantau › Absensi, dan mencetaknya ukuran B5.",
    ],
  },
  {
    id: "2026-12-01k",
    tanggal: "1 Desember 2026",
    judul: "Catat kegiatan tanpa sinyal",
    poin: [
      "Kegiatan dan fotonya sekarang bisa dicatat walau tidak ada sinyal. Isianmu disimpan di HP dan tampil di Beranda sebagai \"Menunggu dikirim\".",
      "Begitu ada internet, JAM mengirimnya sendiri. Tidak akan dobel walau sinyal putus-sambung.",
      "Di Android, kegiatan tetap terkirim walau JAM sudah ditutup. Di iPhone, buka JAM lagi saat ada sinyal supaya terkirim.",
      "Kalau ada yang gagal atau bentrok dengan perubahan lain, Beranda menunjukkan alasannya dan pilihan untuk mencoba lagi.",
      "JAM juga bisa dibuka tanpa sinyal: Beranda minggu ini tampil dari data tersimpan, ditandai jelas dan hanya untuk dilihat.",
    ],
  },
  {
    id: "2026-12-01j",
    tanggal: "1 Desember 2026",
    judul: "Laporan PDF dan pencarian Perpustakaan",
    poin: [
      "Laporan bisa disimpan sebagai PDF: buka \"Cetak / PDF minggu ini\", ketuk \"Cetak / Unduh PDF\", lalu pilih \"Simpan sebagai PDF\". Nama berkasnya sudah otomatis.",
      "Ada laporan bulanan juga (tombol \"Bulanan\"), lengkap dengan foto. Foto bisa disertakan atau tidak.",
      "Pembimbing dan admin bisa mengekspor laporan satu angkatan sekaligus dari halaman Pantau: satu berkas berisi rekap dan laporan setiap anak magang.",
      "Pencarian Perpustakaan lebih pintar: hasil paling cocok di atas, kata yang dicari disorot, bisa pakai \"frasa\" dan -kata untuk mengecualikan, dan bisa diurutkan.",
      "Admin bisa menyalakan halaman publik Perpustakaan untuk karya terpilih (awalnya mati). Karya hanya tampil kalau pembuatnya mengizinkan, dan tanpa nama pembuat.",
    ],
  },
  {
    id: "2026-12-01i",
    tanggal: "1 Desember 2026",
    judul: "Pengingat harian dan catatan pembimbing",
    poin: [
      "Anak magang yang belum mengisi kegiatan akan diingatkan lewat notifikasi di sore hari kerja (jamnya diatur admin, awalnya pukul 16.00).",
      "Pembimbing bisa menandai hari sebagai \"sudah dibaca\" dan menulis catatan singkat di laporan anak magang. Catatannya muncul di Beranda anak magang, dan mereka diberi tahu lewat notifikasi.",
      "Setiap Senin pagi, pembimbing menerima ringkasan minggu lalu: siapa yang sudah lengkap dan siapa yang belum. Ringkasan yang sama ada di halaman Pantau.",
      "Tidak mau menerima salah satunya? Matikan di menu Profil, bagian Notifikasi.",
    ],
  },
  {
    id: "2026-12-01h",
    tanggal: "1 Desember 2026",
    judul: "Layar tidak lagi membesar saat mengetik",
    poin: [
      "Di iPhone, layar tidak lagi otomatis membesar saat kamu mengetuk kolom tulis pesan, pencarian, atau isian lain.",
      "Karena itu, menu bawah dan kolom pesan di Chat tetap di tempatnya saat kamu mengetik.",
    ],
  },
  {
    id: "2026-12-01g",
    tanggal: "1 Desember 2026",
    judul: "Perpustakaan karya anak magang",
    poin: [
      "Ada menu baru, Perpustakaan: tempat menyimpan karya anak magang (tulisan, gambar, dan video YouTube) supaya bisa jadi bahan belajar angkatan berikutnya.",
      "Ketuk \"Bagikan karya\", pilih jenisnya, lalu centang pernyataan izin dan privasi sebelum mengirim. Video cukup ditempel link YouTube-nya.",
      "Karya anak magang tampil untuk semua orang setelah disetujui pembimbing atau admin. Kalau ada yang perlu diperbaiki, catatannya muncul di karyamu.",
      "Cari karya dengan kata kunci, atau saring menurut jenis, kategori, dan angkatan.",
    ],
  },
  {
    id: "2026-12-01f",
    tanggal: "1 Desember 2026",
    judul: "Edit profil dan ganti pembimbing",
    poin: [
      "Profilmu sekarang bisa diubah sendiri: nama, sekolah, jurusan, dan periode magang. Buka menu Profil, ubah, lalu Simpan.",
      "Foto profil bisa diganti dengan foto dari HP. Kalau berubah pikiran, ketuk \"Pakai foto akun Google\".",
      "Admin bisa mengganti pembimbing setiap anak magang, memilih pembimbing saat menyetujui pendaftar, dan memindahkan semua anak bimbingan dari satu pembimbing ke pembimbing lain sekaligus.",
      "Nama pembimbing tampil di Profil, di halaman Pantau, dan di laporan mingguan yang dicetak.",
    ],
  },
  {
    id: "2026-12-01e",
    tanggal: "1 Desember 2026",
    judul: "Stiker baru di chat",
    poin: [
      "Ada paket stiker baru untuk chat grup. Ketuk ikon stiker di chat untuk memakainya.",
      "Admin: satu paket stiker bisa diunggah sekaligus, lengkap dengan hitungan progres. Urutannya mengikuti nama file.",
    ],
  },
  {
    id: "2026-12-01d",
    tanggal: "1 Desember 2026",
    judul: "Data selalu terbaru, tanpa perlu muat ulang",
    poin: [
      "Saat JAM dibuka lagi dari latar belakang, isinya otomatis diperbarui.",
      "Di aplikasi yang terpasang, tarik halaman ke bawah dari paling atas untuk memuat data terbaru.",
      "Admin: pendaftar baru muncul sendiri dalam 30 detik, ada tombol Muat ulang, dan jumlah yang menunggu tampil di menu Admin.",
      "Admin yang menyalakan notifikasi kini diberi tahu setiap ada pendaftar baru.",
      "Pendaftar yang menunggu konfirmasi langsung masuk ke aplikasi begitu akunnya disetujui.",
    ],
  },
  {
    id: "2026-12-01c",
    tanggal: "1 Desember 2026",
    judul: "Menu bawah tetap di tempatnya",
    poin: [
      "Di iPhone, menu bawah dan kolom tulis pesan di Chat tidak lagi turun dan tertutup tepi layar saat halaman digulir.",
      "Kalau masih terjadi setelah memperbarui, tutup JAM sepenuhnya lalu buka lagi.",
    ],
  },
  {
    id: "2026-12-01b",
    tanggal: "1 Desember 2026",
    judul: "Kolom Ruangan di setiap kegiatan",
    poin: [
      "Saat mengisi kegiatan, kini ada kolom Ruangan untuk mencatat di ruang atau unit mana kamu bekerja, seperti di buku laporan sekolah.",
      "Ruangan yang pernah kamu pakai muncul sebagai pilihan cepat, jadi cukup ketuk tanpa mengetik ulang.",
      "Ruangan tampil di daftar kegiatan, di halaman Pantau pembimbing, dan di laporan mingguan yang dicetak.",
    ],
  },
  {
    id: "2026-12-01",
    tanggal: "1 Desember 2026",
    judul: "JAM makin cepat dan nyaman",
    poin: [
      "Logo baru dan layar pembuka saat aplikasi dibuka.",
      "Pindah halaman terasa lebih cepat, dengan transisi lembut.",
      "Menu bawah menampilkan nama halaman yang sedang dibuka.",
      "Di laptop atau komputer, kini ada menu samping dan tabel mingguan di halaman Pantau.",
      "Tombol ganti minggu lebih lega, dan kolom tanggal serta jam rapi di iPhone.",
      "Keamanan diperkuat, termasuk unggah foto dan notifikasi.",
      "Mulai sekarang JAM memberi tahu saat ada versi baru, lengkap dengan catatan seperti ini.",
    ],
  },
];

export const SEEN_KEY = "jam_seen_release";

// Entries newer than the one the person last saw (newest first, at most 3).
export function unseen(seenId: string | null): Rilis[] {
  if (!CHANGELOG.length) return [];
  if (!seenId) return CHANGELOG.slice(0, 1);
  const i = CHANGELOG.findIndex((r) => r.id === seenId);
  if (i === 0) return [];
  return CHANGELOG.slice(0, i === -1 ? 1 : Math.min(i, 3));
}
