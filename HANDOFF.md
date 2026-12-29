# HANDOFF · JAM (Jejak Anak Magang)

Berkas ini supaya pemilik bisa pindah ke akun Claude atau agent lain (misalnya saat kuota habis) tanpa kehilangan konteks.
Agent baru: **baca berkas ini dulu sampai habis**, lalu README.md dan SETUP.md.

> **Aturan wajib:** setiap PR yang mengubah app (kode, skema, env, alur, keputusan) **harus memperbarui HANDOFF.md di PR yang sama**:
> tambahkan baris di "Riwayat PR", perbarui bagian yang berubah, dan perbarui "Pekerjaan tertunda".
> Ubah juga tanggal "Terakhir diperbarui" di bawah.

**Terakhir diperbarui:** 29 Desember 2026 (PR #34: cari baris langsung + peringatan uraian mirip teman).

---

## 1. Ringkasan app

JAM adalah web app (PWA) untuk anak magang di Instalasi IT RSUD Sidoarjo.

- **Anak magang** mendaftar sendiri dengan akun Google, mencatat kegiatan harian + foto dari HP, absen Masuk/Pulang dengan geser (geofence), dan mencetak laporan mingguan di kertas **Legal** (sejak 11 Des 2026; sebelumnya B5). Tanda tangan pembimbing tetap di buku kertas, **tidak ada verifikasi/tanda tangan di app**.
- **Pembimbing (mentor)** melihat laporan semua anak magang (menu Pantau), menulis catatan pembimbing, mengatur shift anak, menyetujui koreksi/izin absensi.
- **Admin** menyetujui pendaftaran akun, mengatur pembimbing, pengaturan cetak, stiker chat, area absensi, shift, pengingat, migrasi database.
- Fitur lain: chat bersama dengan stiker dan notifikasi push, Perpustakaan karya anak magang, pengingat harian dan ringkasan mingguan, mode offline, ekspor PDF, "Apa yang baru" (changelog), banner pasang PWA dan banner versi baru.

Peran pengguna (`users.peran`): `magang`, `pembimbing`, `admin`. Status akun disetujui admin. Email di `ADMIN_EMAILS` otomatis jadi admin.

Konteks organisasi: manajemen menyukai JAM, kemungkinan diperluas ke instalasi lain. Prinsip desain: **berbasis konfigurasi per instalasi** (shift, geofence, toggle fitur, template), tanpa kode khusus per instalasi; data membawa kolom `instalasi`.

PRD: https://claude.ai/artifact/35nuoiFKUM3V5GswWLUHka

## 2. Arsitektur dan stack

| Bagian | Isi |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Hosting | Vercel, project `jejakanakmagang-whh6`, region `sin1` (Singapura), URL produksi https://jam-jam-apa.vercel.app |
| Database utama | **Neon Postgres** (region Singapura). Semua tabel JAM sudah pindah dari Sheets ke Neon pada 3 Desember 2026. Tabel absensi sejak awal di Neon. |
| Cadangan | **Google Sheets** (`JAM - Database` di Drive pemilik). Setelah migrasi, setiap tulis ke Neon juga disalin ke Sheets (`tulis_balik`). Jangan ubah Sheets dengan tangan. |
| Foto | **Google Drive** pemilik (folder `JAM - Jejak Anak Magang`), scope `drive.file`, via refresh token pemilik. Foto diperkecil ke maks. 1600 px di HP. Panggilan Drive dicoba ulang otomatis (rate limit/5xx/koneksi putus) di `lib/drive.ts` (`cobaDrive`), galat lain diubah jadi pesan jelas (`galatDrive`, status 503 supaya antrean offline menyimpan fotonya). |
| Login | Google Sign-In (OAuth), sesi JWT (`jose`) di cookie. |
| Push | Web Push (VAPID), library `web-push`. iPhone hanya jika PWA dipasang (iOS 16.4+). |
| Cron | Vercel Cron (paket Hobby): 15 jadwal harian di `vercel.json`, satu per jam 07.00 to 21.00 WIB, ke `/api/cron/harian?jam=..`. Bisa meleset sampai 1 jam. |
| Cron luar | **cron-job.org** (akun milik pemilik, di luar repo dan Vercel): tiap 5 menit, jam 11 to 14 WIB, Senin to Sabtu, ke `/api/cron/pulang` dengan header `Authorization: Bearer $CRON_SECRET`. Untuk notifikasi jam pulang. Langkah di SETUP.md. |
| PWA | `app/manifest.ts`, service worker dibuat oleh `app/sw.js/route.ts` dari `lib/sw-template.js` dengan nomor build per deploy. |
| Peta | Leaflet (area geofence di Admin). |

Zona waktu semua jam: **WIB (UTC+7)**.

### Peta kode penting

- `app/(main)/…` halaman utama: `beranda`, `kegiatan`, `absensi`, `pantau` (+ `pantau/[userId]`, `pantau/absensi`), `chat`, `perpustakaan`, `profil`, `admin`.
- `app/cetak` cetak laporan (B5/A4), `app/pustaka` halaman publik Perpustakaan (opsional), `app/setup` setup lewat browser, `app/privacy` kebijakan privasi.
- `app/api/…` route API (absensi, admin, auth, chat, cron, kegiatan, foto, karya, push, setup, stiker, dll).
- `lib/tabel.ts` daftar tabel + kolom JAM (dipakai Sheets dan Neon).
- `lib/db.ts` lapisan data (baca/tulis, cache, pilih Sheets atau Neon per tabel).
- `lib/pg.ts`, `lib/pg-sql.ts` akses Neon, skema tabel JAM, tabel `jam_migrasi`.
- `lib/migrasi.ts` alur migrasi Sheets ke Neon (Admin › Migrasi).
- `lib/absensi/` absensi: `skema.ts` (tabel Postgres), `jadwal.ts` (shift, jam per hari, aturan terlambat), `geo.ts` (geofence), `layanan.ts` (aturan masuk/pulang/offline), `store.ts`, `rekap.ts`.
- `lib/mirip.ts`, `lib/mirip-server.ts`, `app/api/kegiatan/mirip/route.ts` peringatan uraian mirip laporan teman.
- `lib/changelog.ts` catatan rilis "Apa yang baru".
- `lib/pengingat.ts` pengingat harian dan ringkasan mingguan.
- `lib/absensi/notif-pulang.ts` + `app/api/cron/pulang/route.ts` notifikasi jam pulang; `lib/cron-auth.ts` cek `CRON_SECRET` untuk kedua route cron.
- `lib/publik.ts`, `lib/pustaka.ts`, `lib/karya.ts`, `lib/cari.ts` Perpustakaan.
- `lib/offline-client.ts`, `lib/offline-server.ts`, `lib/antrean-core.js`, `components/OfflineSync.tsx` mode offline.
- `lib/demo.ts` mode demo lokal (`JAM_DEMO=1 npm run dev`, mati otomatis di Vercel).
- `scripts/uji-absensi.ts` uji aturan terlambat (`npm run test:absensi`).
- `scripts/uji-mirip.ts` uji pemeriksa kemiripan uraian (`npm run test:mirip`).

## 3. Variabel lingkungan (nama saja)

Semua diisi di Vercel › project `jejakanakmagang-whh6` › Settings › Environment Variables. **Jangan pernah menulis nilainya di repo atau di memori.**

| Nama | Untuk apa |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | OAuth client (login + akses Drive/Sheets) |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret |
| `GOOGLE_REFRESH_TOKEN` | Akses Drive/Sheets atas nama pemilik (dari `/setup`) |
| `SHEET_ID` | Spreadsheet `JAM - Database` |
| `DRIVE_FOLDER_ID` | Folder induk foto |
| `SESSION_SECRET` | Tanda tangan cookie sesi |
| `ADMIN_EMAILS` | Email admin, dipisah koma |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notifikasi push |
| `CRON_SECRET` | Pengaman `/api/cron/harian` (Vercel mengirimnya otomatis) dan `/api/cron/pulang` (cron-job.org mengirimnya lewat header) |
| `DATABASE_URL` (atau `POSTGRES_URL`) | Connection string Neon (pooled) |
| `JAM_INSTALASI` | Kode instalasi bawaan untuk user tanpa instalasi (default `utama`) |
| `JAM_DB` | Saklar darurat: `sheets` memaksa semua tabel memakai Sheets. Biasanya kosong. |
| `JAM_DEMO`, `JAM_NEON_HTTP` | Hanya untuk lokal (demo, uji Neon palsu). Tidak dipakai di Vercel. |

Contoh lengkap dengan penjelasan: `.env.example`. Halaman `/setup` menunjukkan variabel yang sudah terisi.

## 4. Deploy dan cek status

- **Deploy otomatis:** setiap merge ke `main` di GitHub dideploy Vercel ke produksi. Branch lain mendapat preview deployment.
- **Pemilik tidak memakai terminal.** Semua setup lewat browser: Vercel dashboard dan halaman `/setup`.
- **Cek status:** Vercel dashboard › project `jejakanakmagang-whh6` › Deployments (status Ready/Error, log build). Repo ini tidak menerima status deployment Vercel di GitHub API, jadi cek di dashboard Vercel (atau minta pemilik mengirim tangkapan layar).
- Setelah mengubah env var: Deployments › ⋯ › **Redeploy**.
- Setiap deploy memunculkan banner "Versi baru tersedia" di app; catatan "Apa yang baru" muncul jika ada entri baru di `lib/changelog.ts`.
- Cek sebelum PR: `npm run typecheck`, `npm run build`, `npm run test:absensi` jika menyentuh absensi, dan `npm run test:mirip` jika menyentuh pemeriksa kemiripan.
- **Foto gagal tersimpan / Beranda menulis "Akses JAM ke Google Drive terputus":** refresh token pemilik kedaluwarsa atau dicabut. Penyebab tersering: OAuth consent screen di Google Cloud masih *Testing* (token mati tiap 7 hari). Ubah ke *In production* (lihat SETUP.md), lalu buka `/setup` untuk menyambungkan ulang dan perbarui `GOOGLE_REFRESH_TOKEN` di Vercel + Redeploy. Log Vercel menulis baris `[drive] … gagal (status …, alasan …)` untuk setiap galat Drive.
- Uji tampilan lokal tanpa akun Google: `JAM_DEMO=1 npm run dev`, ganti pengguna dengan cookie `jam_demo_as` (`budi@demo.id` magang, `rina@demo.id` pembimbing, `admin@demo.id` admin).

## 5. Skema data

### Tabel JAM (`lib/tabel.ts`)

Sama persis di Neon (tabel) dan Sheets (tab, baris 1 = nama kolom). App melihat semua nilai sebagai string. **Kolom baru selalu ditambahkan di akhir**, supaya baris lama di Sheets tetap sejajar.

- `users`: id, email, nama, peran, pembimbing_id, sekolah, jurusan, tgl_mulai, tgl_selesai, status, foto_url, didaftar_pada, disetujui_oleh, disetujui_pada, foto_drive_id, notif_mati, instalasi
- `kegiatan`: id, user_id, tanggal, jam_mulai, jam_selesai, uraian, kategori, dibuat_pada, diubah_pada, ruangan
- `foto`: id, kegiatan_id, user_id, drive_file_id, keterangan, urutan, dibuat_pada
- `chat`: id, user_id, tipe, isi, stiker_id, dikirim_pada
- `stiker`: id, nama, drive_file_id, urutan, aktif
- `notif` (langganan push): id, user_id, endpoint, langganan, dibuat_pada
- `pengaturan` (kunci/nilai): antara lain `nama_instansi`, `ukuran_kertas`, `hari_kerja`, `jam_pengingat`, `ringkasan_mingguan`, `pustaka_publik`, `pustaka_publik_index`; kunci berawalan `_` adalah penanda internal (mis. `_pengingat_terkirim`).
- `karya` (Perpustakaan): id, user_id, judul, jenis, kategori, angkatan, ringkasan, isi, youtube_id, status, catatan_tinjau, ditinjau_oleh, ditinjau_pada, persetujuan_pada, dibuat_pada, diubah_pada, izin_publik, tampil_publik, publik_oleh, publik_pada
- `karya_gambar`: id, karya_id, user_id, drive_file_id, urutan, dibuat_pada
- `catatan` (catatan pembimbing / tanda sudah dibaca): id, magang_id, tanggal, penulis_id, jenis, isi, dibuat_pada
- `jam_migrasi` (hanya Neon): tabel, mode (`sheets`/`kunci`/`neon`), tulis_balik, laporan, diubah_oleh, diubah_pada

### Tabel absensi (hanya Neon, `lib/absensi/skema.ts`)

Dibuat otomatis saat pertama dipakai. Semua punya kolom `instalasi` dan setiap kueri difilter per instalasi.

- `absensi_pengaturan`: per instalasi: area (polygon jsonb), shift (jsonb, termasuk jam per hari), hari_kerja.
- `absensi`: satu sesi per anak per hari (`unique (instalasi, user_id, tanggal)`), jadwal disalin saat masuk (ubah shift tidak mengubah data lama), lokasi + akurasi masuk/pulang, offline, terlambat_menit, pulang_cepat_menit, status (`hadir`/`izin`/`sakit`), dikoreksi.
- `absensi_pengajuan`: koreksi/izin/sakit, status `menunggu`/`disetujui`/`ditolak`.
- `absensi_log`: log audit semua aksi (sebelum/sesudah).
- `absensi_shift_user`: shift yang ditetapkan untuk tiap anak (tanpa baris = Normal).
- `absensi_notif`: notifikasi yang sudah terkirim per sesi absen (`absensi_id`, `jenis`, mis. `pulang`); kunci utama mencegah kirim dua kali. Ini tabel terbaru, yang dicek `pastikanSkema` di `store.ts`.

Untuk mengubah tabel absensi: tambahkan statement baru di akhir `SKEMA` dan naikkan pengecekan di `store.ts`.

## 6. Fitur dan keputusan

### Laporan harian dan cetak
- Kegiatan harian dengan jam, uraian, kategori, **ruangan**, dan foto.
- Cetak laporan kegiatan (mingguan, bulanan, per angkatan) **selalu kertas Legal** (216 × 356 mm), margin 6 mm di semua sisi (`KERTAS_LAPORAN` di `components/LaporanCetak.tsx`). Toolbar cetak tidak lagi menampilkan pilihan kertas untuk laporan kegiatan. Keputusan pemilik 11 Des 2026.
- Tata letak laporan **tanpa tabel**: kop satu baris, identitas satu baris, lalu daftar per hari (hari/tanggal di kiri, kegiatan "jam · ruangan — [kategori] uraian" di kanan, garis tipis antarhari). Bulanan diberi judul per minggu.
- **Kolase foto selalu satu halaman** dengan keterangan (hari, tanggal, ruangan, keterangan foto atau uraian). Jumlah kolom dipilih otomatis (`tataKolase`, 1 to 6 kolom, sel mendekati 4:3/3:4), foto terakhir melebar mengisi sisa baris. Maks. 48 foto; lebihnya tidak dicetak dan judul menulis "(48 dari N foto)".
- Tanda tangan: **Instruktur** (pembimbing sekolah, kiri, nama dikosongkan untuk ditulis tangan) dan **Pembimbing** (kanan), juga di cetak absensi per anak.
- Pengaturan Admin "Kertas cetak absensi" (B5/A4) kini hanya berlaku untuk cetak absensi. Ringkasan di awal ekspor angkatan masih berupa tabel (daftar anak), hanya laporan per anak yang tanpa tabel.
- Ekspor PDF mingguan, bulanan, per angkatan.
- Pembimbing melihat semua anak magang (Pantau), tabel mingguan di desktop, catatan pembimbing per hari.

### Absensi (PR #23 to #25, #28, #29)
- Tab Absensi **hanya untuk anak magang**. Admin dan pembimbing memakai **Pantau** (beranda staf mengarah ke Pantau); admin tidak butuh tab Absensi.
- Masuk/Pulang dengan **geser**, dicek **geofence** (satu polygon area per instalasi, diatur di peta Admin). Akurasi GPS maks. 150 m. **Tanpa selfie.** Foto (jika ada) di Drive.
- Shift: `normal`, `pagi`, `sore`, `malam` (jam pagi/sore/malam masih placeholder, admin bisa ubah di Admin › Shift).
- **Shift ditetapkan per anak** oleh pembimbing/admin; default Normal. Terlambat selalu dihitung dari shift anak itu.
- **Jam Normal per hari:** Senin to Kamis 07.00 to 14.15, Jumat 07.30 to 11.30, Sabtu 07.00 to 12.30 (bisa diubah di Admin › Shift).
- **Tanpa toleransi terlambat**: terlambat 1 detik pun dicatat (dalam menit, ditampilkan jam/menit).
- Koreksi, izin, sakit diajukan anak, disetujui **pembimbing atau admin**. Lupa absen pulang ditangani lewat koreksi.
- Absen offline disimpan di HP dan dikirim saat online (maks. 24 jam).
- Rekap harian/mingguan/bulanan di Pantau, cetak B5.

### Perpustakaan (PR #18, #21)
- Karya anak magang (tulisan, gambar, video YouTube) dengan izin penulis, tinjauan admin, privasi.
- Pencarian. Halaman publik `/pustaka` **mati secara bawaan**; karya tampil publik hanya jika admin menyalakan halaman, karya sudah terbit, penulis setuju, dan admin memilih karya itu. Tanpa data identitas.

### Pengingat (PR #20)
- Pengingat harian (jam dipilih admin, 07.00 to 21.00 WIB) untuk anak yang belum mencatat, ringkasan mingguan Senin pagi untuk pembimbing, catatan pembimbing. Tidak kenal hari libur nasional. Pengguna bisa mematikan jenis notifikasi di Profil.

### Notifikasi jam pulang (PR #32)
- Saat jam pulang sesi tiba dan anak belum geser Pulang: satu push "Sudah jam pulang", bergetar (`vibrate`, hanya Android; iPhone mengikuti pengaturan HP) dan tetap di layar sampai diketuk.
- Jam pulang diambil dari `jadwal_pulang` yang disalin saat masuk, jadi Jumat/Sabtu ikut jam hari itu.
- Dikirim paling lambat 60 menit setelah jam pulang; setiap sesi sekali saja (tabel `absensi_notif`).
- Pemicu: cron-job.org tiap 5 menit, karena Vercel Cron gratis meleset sampai 1 jam. Keputusan pemilik (10 Des 2026). pg_cron di Neon tidak dipakai karena paket gratis Neon tidur setelah 5 menit dan pg_cron tidak jalan saat tidur (berbeda dengan app SIQURA yang memakai Supabase).
- Jadwal cron-job.org sengaja dibatasi jam 11 to 14 supaya Neon tidak terus terjaga. **Jika jam shift berubah atau shift Pagi/Sore/Malam dipakai, jadwal di cron-job.org harus disesuaikan.**
- Anak bisa mematikan di Profil (`notif_mati` berisi `pulang`).

### Peringatan uraian mirip teman (PR #34)
- Permintaan pemilik (29 Des 2026), setelah ada anak magang yang menyalin uraian dari temannya.
- `lib/mirip.ts` (murni, diuji `npm run test:mirip`): teks dinormalkan lalu dibandingkan per potongan 3 kata. Skor = bagian potongan yang sama, dicek dua arah (menyalin sebagian, atau memuat uraian teman utuh lalu menambah kalimat). Mirip jika skor ≥ 0,6. Uraian di bawah 8 kata tidak dicek.
- Pembanding: kegiatan anak magang **lain di instalasi yang sama**, ±14 hari dari tanggal kegiatan (`lib/mirip-server.ts`).
- Form kegiatan: sebelum menyimpan (hanya saat online, maks. 5 detik, gagal = dilewati), `POST /api/kegiatan/mirip`. Jika mirip: peringatan dengan "Ubah dulu" / "Tetap simpan". **Tidak memblokir** (keputusan bawaan; kegiatan bersama seperti rapat bisa wajar mirip). Nama teman tidak ditampilkan ke anak.
- Pantau › anak magang: tanda "Mirip laporan X (tanggal, % sama) · Y menulis lebih dulu" di kegiatan kedua anak (urutan dari `dibuat_pada`). Tidak ada kolom/tabel baru; dihitung saat halaman dibuka.
- Belum ada: tanda di daftar Pantau, di cetakan, atau notifikasi ke pembimbing. Pilihan "blokir" juga belum ada; tanyakan pemilik jika diminta.

### Cari satu baris untuk ubah/hapus (PR #34)
- Laporan anak magang (28 Des 2026): saat menyimpan kegiatan yang diubah muncul "Kegiatan ini sudah dihapus di tempat lain", padahal halaman ubahnya tampil lengkap dengan foto. Pesan itu muncul jika `PATCH /api/kegiatan/[id]` menjawab 404.
- Sebelumnya route ubah/hapus kegiatan, unggah/hapus foto, dan halaman ubah memakai `find()`, yang membaca **seluruh tabel dari cache** (memori 4 detik + data cache Next 60 detik). Sekarang memakai `cari(tabel, { id }, { fresh: true })`, satu baris langsung dari database. Tampilan foto (`GET /api/foto/[id]`) memakai `cari` per id yang di-cache dan dibersihkan setiap tulis.
- Penyebab pasti kasus itu belum terkonfirmasi: bisa cache yang basi, bisa juga kegiatannya memang terhapus dan halaman ubah diambil dari salinan offline service worker. Data anak tetap aman di antrean HP; di Beranda ada tombol "Simpan sebagai kegiatan baru".
- Aturan: untuk tulis/hapus berdasarkan id, pakai `cari(..., { id }, { fresh: true })`, jangan `find()`.

### Migrasi ke Neon (PR #26, #27, selesai 3 Desember 2026)
- Semua tabel JAM di Neon, tulis balik ke Sheets sebagai cadangan.
- Admin › Migrasi: salin uji, pindahkan semua, kembalikan ke Sheets. Kartu migrasi disembunyikan setelah selesai.
- Darurat: `JAM_DB=sheets` di Vercel lalu Redeploy. Jangan tekan "Samakan Sheets" selama `JAM_DB=sheets`. Detail di SETUP.md.

### Lainnya
- Chat bersama dengan stiker (pemilik membuat stikernya sendiri, unggah di Admin) dan notifikasi.
- Mode offline untuk kegiatan + foto (PR #22).
- Tampilan: logo + palet **Miami Nights**, layout desktop dengan sidebar, tab bar HP yang melebar, transisi blur-dissolve, tarik untuk muat ulang.
- Keputusan organisasi: anak magang mengikuti pre-test, post-test, dan penilaian akhir. **Sertifikat diterbitkan resmi oleh Diklit rumah sakit, jadi tidak ada fitur sertifikat.** Rotasi hanya ada di instalasi pelayanan medis, tidak di IT.

## 7. Aturan kerja

- **Bahasa Indonesia** untuk percakapan dengan pemilik, teks di app, dan catatan rilis.
- **Changelog:** setiap perubahan yang terlihat pengguna menambah entri di **paling atas** `CHANGELOG` pada `lib/changelog.ts` (id unik berbasis tanggal, mis. `2026-12-15`, rilis kedua `2026-12-15b`). Saat merge branch, pertahankan semua entri dan pastikan id tidak bentrok.
- **PR:** kerjakan di branch, buka PR, **tanyakan persetujuan pemilik sebelum merge**. Pemilik biasanya merge setelah ditanya.
- **HANDOFF.md:** setiap PR yang mengubah app wajib memperbarui berkas ini (lihat aturan di atas).
- **Cetak:** laporan kegiatan kertas Legal margin tipis, ringkas tanpa tabel, kolase foto 1 halaman; cetak absensi mengikuti pengaturan B5/A4.
- Pemilik tidak memakai terminal; semua langkah untuk pemilik lewat browser (Vercel, `/setup`, halaman Admin).
- Konfigurasi per instalasi, bukan kode khusus per instalasi.
- Pemilik ingin diberi tahu jika sesuatu tidak perlu atau terlihat aneh, bukan diikuti diam-diam.
- Jangan pernah menyimpan rahasia (nilai env var, token) di repo.

## 8. Riwayat PR (semua sudah di-merge ke `main`)

| PR | Tanggal merge | Isi |
| --- | --- | --- |
| #1 | 1 Des 2026 | MVP JAM: catat harian, foto, cetak mingguan, chat, PWA |
| #2 | 1 Des 2026 | Halaman Kebijakan Privasi untuk Google OAuth |
| #3 | 1 Des 2026 | Setup lewat browser: halaman `/setup` |
| #4 | 1 Des 2026 | Setup: info deployment untuk cek env Vercel |
| #5 | 1 Des 2026 | Setup: pesan jelas jika izin Drive tidak dicentang |
| #6 | 1 Des 2026 | Setup: perbaikan 500 setelah login Google, retry aman |
| #7 | 1 Des 2026 | Tampilan desktop: sidebar, tabel pantau mingguan |
| #8 | 1 Des 2026 | Percepat navigasi: region Singapura, cache Sheets |
| #9 | 1 Des 2026 | Logo baru, splash, tab bar melebar, transisi blur dissolve |
| #10 | 1 Des 2026 | Perkuat keamanan: upload foto, kunci `/setup`, notifikasi |
| #11 | 1 Des 2026 | Koreksi tampilan HP |
| #12 | 1 Des 2026 | Notifikasi versi baru, "Apa yang baru", banner pasang PWA |
| #13 | 1 Des 2026 | Input Ruangan di kegiatan |
| #14 | 1 Des 2026 | Menu bawah tetap di iPhone |
| #15 | 1 Des 2026 | Data selalu terbaru di PWA |
| #16 | 1 Des 2026 | Unggah stiker sekaligus dengan progres |
| #17 | 1 Des 2026 | Edit profil, admin ganti pembimbing |
| #18 | 1 Des 2026 | Perpustakaan karya anak magang |
| #19 | 1 Des 2026 | Cegah zoom otomatis saat mengetik di iPhone |
| #20 | 1 Des 2026 | Pengingat harian, ringkasan mingguan, catatan pembimbing |
| #21 | 1 Des 2026 | Ekspor PDF, pencarian Perpustakaan, halaman publik opsional |
| #22 | 1 Des 2026 | Mode offline |
| #23 | 3 Des 2026 | Absensi: geser Masuk/Pulang, geofence, shift, koreksi, rekap |
| #24 | 3 Des 2026 | Absensi: perapihan teks terlambat, antrean, tabel HP |
| #25 | 3 Des 2026 | Absensi jadi tab sendiri, beranda staf ke Pantau |
| #26 | 3 Des 2026 | Migrasi data JAM dari Sheets ke Neon |
| #27 | 3 Des 2026 | Neon: baca hanya baris yang perlu; kartu migrasi disembunyikan |
| #28 | 3 Des 2026 | Absensi: shift per anak magang |
| #29 | 4 Des 2026 | Absensi: jam Normal per hari (Jumat, Sabtu) |
| #30 | 4 Des 2026 | HANDOFF.md dan CLAUDE.md |
| #31 | 10 Des 2026 | Simpan foto: coba ulang otomatis saat Drive sibuk, pesan galat jelas (bukan "server sibuk") |
| #32 | 11 Des 2026 | Notifikasi jam pulang (bergetar) lewat cron-job.org |
| #33 | 11 Des 2026 | Cetak laporan: kertas Legal, margin 6 mm, tanpa tabel, kolase foto 1 halaman, TTD Instruktur kosong |
| #34 | (belum merge) | Ubah/hapus kegiatan dan unggah foto mencari kegiatan langsung di database (bukan cache), pesan "tidak ditemukan" lebih jelas; peringatan uraian mirip laporan anak magang lain + tanda di Pantau |

## 9. Pekerjaan tertunda

### Modul penilaian (belum dimulai)
- Isi rencana: pre-test, post-test, dan penilaian akhir anak magang.
- **Jangan mulai sampai pemilik bilang mulai.** Pemilik mengirim contoh berkas bertahap sampai lengkap; simpan sebagai pengetahuan dulu.
- **Contoh 1** (3 Des 2026): `FORM PENILAIAN POLTEKES Malang 26.xls`, tab **PRAKTEK** (form penilaian dari sekolah):
  - Kepala: institusi, jenis pendidikan, periode, nama penilai, jabatan.
  - Per anak: nilai **Pengetahuan (Knowledge)**, **Sikap (Attitude)**, **Keterampilan (Skill)**; total = jumlah ketiganya; ditambah **Nilai Ujian Akhir** (presentasi kasus).
  - Catatan/rekomendasi.
  - Kategori: A 79 to 100, B 69 to 78, C 55 to 68, D 41 to 55, E maks. 40. **Batas C/D tumpang tindih di 55** (perlu ditanyakan ke pemilik).
  - Tab **UJIAN STASE** ada tetapi belum ditinjau.
- Pertanyaan terbuka ke pemilik: siapa yang menilai, format pre/post-test, apakah tab Ujian Stase dibutuhkan.

### Masukan anak magang (10 Des 2026)
- ~~TTD Instruktur~~: selesai di PR #33, nama dikosongkan (keputusan pemilik). Rekap absensi gabungan (`/cetak/absensi/rekap`) tidak punya kotak tanda tangan.
- **Jam pulang Jumat 11.30 / Sabtu 12.30**: sudah ada di kode sejak PR #29. Pemilik diminta mengecek Admin › Shift apakah jam Jumat/Sabtu tersimpan di produksi (bisa hilang jika setelan Shift disimpan dari halaman versi lama). Jika sudah ada: tampilkan jadwal seminggu di tab Absensi.
- **Form Koreksi**: untuk anak magang, ganti dropdown Shift dengan teks jam shift pada tanggal yang dipilih (teks sekarang terpotong di HP dan tidak jelas jam Jumat/Sabtu-nya).
- **Data Jumat 4 Des 2026**: anak yang absen masuk sebelum PR #29 ter-deploy (merge 09.05 WIB) menyimpan jadwal lama 07.00 to 14.15, sehingga tercatat pulang cepat ±2 j 45 m. Usulan: tombol Admin "Hitung ulang jadwal" per tanggal (jam masuk/pulang asli tetap, tercatat di log).

### Lain-lain
- Branch `claude/project-thread-76an4n` berisi WIP cetak gaya "koran" (`components/LaporanKoran.tsx`, halaman sampul, kolase foto), belum di-merge dan belum dibahas lanjut.
- Jam shift Pagi/Sore/Malam masih placeholder sampai jam sebenarnya dikonfirmasi.
- Perluasan ke instalasi lain (siapkan lewat konfigurasi per instalasi).
