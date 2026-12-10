# Setup JAM (lewat browser saja, ±15 menit)

Tidak perlu terminal atau install apa pun. Yang dibutuhkan: Gmail admin (Drive-nya dipakai untuk foto), akun Vercel, dan Google Cloud Console.
Contoh di bawah memakai alamat `https://jam-jam-apa.vercel.app`; ganti dengan alamat Vercel-mu.

## 1. Google Cloud

1. https://console.cloud.google.com → buat project, misalnya **JAM**.
2. **APIs & Services → Library**: aktifkan **Google Drive API** dan **Google Sheets API**.
3. **OAuth consent screen** (Google Auth Platform):
   - Audience: **External**.
   - Branding: App name `JAM`, email dukungan, **App home page** `https://jam-jam-apa.vercel.app`,
     **Privacy policy** `https://jam-jam-apa.vercel.app/privacy`, **Authorized domains** `jam-jam-apa.vercel.app`.
   - Data access / Scopes: tambahkan `.../auth/drive.file`.
   - Audience → **Publish app** (status *In production*). Kalau masih *Testing*, hanya test user yang bisa login dan token Drive kedaluwarsa tiap 7 hari.
4. **Credentials → OAuth client ID** (Web application):
   - Authorized JavaScript origins: `https://jam-jam-apa.vercel.app`
   - Authorized redirect URIs: `https://jam-jam-apa.vercel.app/api/setup/callback`
   - Simpan **Client ID** dan **Client secret**.

## 2. Vercel: isi 3 variabel pertama

Vercel → project JAM → **Settings → Environment Variables**:

| Nama | Isi |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Client ID dari langkah 1.4 |
| `GOOGLE_CLIENT_SECRET` | Client secret dari langkah 1.4 |
| `ADMIN_EMAILS` | Gmail admin (pisahkan koma jika lebih dari satu) |

Lalu **Deployments → ⋯ → Redeploy**.

## 3. Halaman Setup di app

1. Buka `https://jam-jam-apa.vercel.app/setup`. Halaman ini menunjukkan variabel mana yang sudah terisi dan alamat yang harus terdaftar di Google Cloud.
2. Klik **Hubungkan Google Drive**, login dengan Gmail admin, lalu izinkan. Kalau muncul "Google hasn't verified this app", pilih *Advanced → Go to JAM*. Itu aman karena app-nya milikmu sendiri.
3. JAM otomatis membuat folder **JAM - Jejak Anak Magang** dan spreadsheet **JAM - Database** di Drive-mu, lalu menampilkan nilai berikut. **Halaman itu hanya tampil sekali**, jadi salin semuanya ke Vercel → Environment Variables:
   `GOOGLE_REFRESH_TOKEN`, `DRIVE_FOLDER_ID`, `SHEET_ID`, `SESSION_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
4. **Redeploy** sekali lagi.

Kalau halaman hasil tertutup sebelum semuanya tersalin: hapus folder/spreadsheet yang baru dibuat di Drive (opsional), lalu klik **Hubungkan Google Drive** lagi.

App hanya punya akses `drive.file`: ia hanya bisa membuka file dan folder yang dibuatnya sendiri, bukan seluruh Drive-mu.

## 4. Mulai pakai

1. Buka `https://jam-jam-apa.vercel.app`, **Masuk dengan Google** memakai Gmail admin, isi formulir: akunmu langsung aktif sebagai admin.
2. Bagikan link app ke pembimbing dan anak magang. Mereka mendaftar sendiri, lalu kamu setujui di menu **Admin**.
3. **Admin → Pengaturan**: nama instansi (kop laporan), ukuran cetak (B5/A4), hari kerja.
4. **Admin → Stiker chat**: unggah stiker (PNG/WebP transparan, 512×512 px).
5. **Admin → Pengingat & ringkasan**: supaya pengingat harian dan ringkasan mingguan jalan, tambahkan variabel `CRON_SECRET` di Vercel (kartu itu menampilkan nilai siap salin), lalu Redeploy. Di kartu yang sama, pilih jam pengingat (07.00–21.00 WIB) atau matikan.

## Batasan yang perlu diketahui

- Chat diperbarui tiap ±5 detik (Sheets bukan database realtime).
- Notifikasi di iPhone hanya jalan jika JAM sudah di-install ke layar utama (iOS 16.4+).
- Foto diperkecil otomatis ke maks. 1600 px sebelum diunggah.
- Pengingat memakai Vercel Cron. Paket Hobby (gratis) hanya mengizinkan tiap jadwal jalan sekali sehari dan bisa meleset sampai ±1 jam, jadi `vercel.json` berisi 15 jadwal harian (satu per jam, 07.00–21.00 WIB). Setiap kunjungan hanya mengirim kalau jamnya sudah lewat jam yang dipilih admin dan hari itu belum terkirim, jadi tidak ada notifikasi ganda. Hari libur nasional tidak dikenali: matikan pengingat di Admin kalau perlu.

## Alternatif: lewat terminal

Developer bisa memakai `npm run setup:token` dan `npm run setup:vapid` (lihat folder `scripts/`) sebagai pengganti langkah 3.
Untuk itu tambahkan juga redirect URI `http://localhost:53682/oauth2callback` di OAuth client.

## Absensi (Postgres di Neon)

Absensi disimpan di Postgres (Neon), bukan di Google Sheets, supaya tidak ada absen yang hilang atau dobel walau banyak orang absen di menit yang sama.

1. Di Neon (region **AWS Asia Pacific (Singapore)**), klik **Connect**, pilih **pooled**, salin connection string-nya.
2. Di Vercel › Settings › Environment Variables, isi `DATABASE_URL` dengan string itu, lalu Redeploy.
3. Buka **Admin › Absensi**. Tabel dibuat otomatis. Periksa area di peta dan jam shift.

Setiap anak magang dan pembimbing punya **instalasi** (kolom `instalasi` di tab `users`; kosong = `JAM_INSTALASI` atau `utama`). Area, shift, dan hari kerja diatur per instalasi di halaman Admin, tanpa mengubah kode. Jadwal disalin ke setiap absen, jadi mengubah jam shift tidak mengubah data lama.

## Notifikasi jam pulang (cron-job.org)

Saat jam pulang shift tiba, anak magang yang belum geser **Pulang** mendapat satu notifikasi yang bergetar (getar di Android; di iPhone mengikuti pengaturan notifikasi HP). Vercel Cron gratis bisa meleset sampai 1 jam, jadi pemicunya memakai **cron-job.org** (gratis), yang memanggil JAM tiap 5 menit.

Syarat: `CRON_SECRET` sudah diisi di Vercel (lihat langkah 4.5) dan Absensi sudah tersambung ke Neon.

1. Daftar di **https://cron-job.org** lalu masuk. Di **Settings** akun, pilih zona waktu **Asia/Jakarta**.
2. Klik **Create cronjob**:
   - **Title**: `JAM jam pulang`
   - **URL**: `https://jam-jam-apa.vercel.app/api/cron/pulang`
   - **Execution schedule**: pilih **Custom**, lalu menit **setiap 5 menit** (0, 5, 10, … 55), jam **11, 12, 13, 14**, hari **Senin sampai Sabtu**.
3. Buka tab **Advanced** › **Headers**, tambahkan:
   - Key: `Authorization`
   - Value: `Bearer ` diikuti nilai `CRON_SECRET` (ada spasi setelah `Bearer`; nilainya ada di kartu **Admin › Pengingat & ringkasan** atau di Vercel).
4. Simpan. Klik **Test run**: hasil yang benar adalah status **200** dengan isi seperti `{"ok":true,"terkirim":0}`. Status 401 berarti header `Authorization` salah.

Catatan:
- Jam 11 sampai 14 mencakup jam pulang Normal (Jumat 11.30, Sabtu 12.30, Senin sampai Kamis 14.15). Kalau jam shift diubah atau shift Pagi/Sore/Malam mulai dipakai, sesuaikan jam di cron-job.org supaya mencakup jam pulang yang baru. Jadwal dibatasi supaya database Neon (paket gratis) tidak terus terjaga sepanjang hari.
- Setiap sesi absen hanya diingatkan **sekali**, paling lambat 60 menit setelah jam pulangnya. Panggilan ganda tidak mengirim dua kali.
- Anak magang bisa mematikannya di **Profil › Notifikasi** ("Pengingat jam pulang").
- Riwayat panggilan bisa dilihat di cron-job.org (**History**).

## Pindah semua data ke Neon (Admin › Migrasi)

Setelah `DATABASE_URL` terisi, kartu **Database · migrasi ke Neon** muncul di halaman Admin.

1. **Salin uji dari Sheets**: aman kapan saja. Sheets hanya dibaca, aplikasi tetap memakai Sheets. Tabel menunjukkan jumlah baris di Sheets dan Neon, serta nilai yang tidak bisa disalin (misalnya tanggal yang diketik manual). Perbaiki di Sheets lalu salin lagi; hasilnya selalu sama, tidak pernah ganda.
2. **Pindahkan semua ke Neon**: simpan data ditahan sekitar 1 menit, semua tab disalin sekali lagi, jumlahnya dicocokkan, lalu aplikasi memakai Neon. Kalau ada yang tidak cocok, pemindahan dibatalkan otomatis dan aplikasi tetap di Sheets.
3. Setelah pindah, setiap perubahan tetap disalin ke Sheets sebagai cadangan (bisa dimatikan). Jangan ubah Sheets dengan tangan lagi: perubahan itu tidak terlihat di aplikasi.
4. **Kembalikan ke Sheets**: menulis data terbaru dari Neon ke Sheets, lalu aplikasi memakai Sheets lagi.

Darurat (misalnya halaman Admin tidak bisa dibuka): isi `JAM_DB=sheets` di Vercel lalu Redeploy. Aplikasi langsung memakai Sheets lagi, dan data baru masuk ke Sheets. Untuk kembali ke Neon: saat sepi, tekan **Pindahkan semua ke Neon** di Admin (Neon disalin ulang dari Sheets), lalu hapus `JAM_DB` dan Redeploy. Jangan tekan **Samakan Sheets** selama `JAM_DB=sheets`, karena itu menimpa Sheets dengan data Neon yang lebih lama.
