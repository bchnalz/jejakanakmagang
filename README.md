# JAM · Jejak Anak Magang

> Catat jejakmu tiap hari, cetak tiap minggu.

App untuk anak magang mencatat kegiatan harian + foto dari HP. Tiap minggu laporannya dicetak (B5 atau A4), dijepret ke buku laporan sekolah, lalu ditandatangani pembimbing.

- **Anak magang**: daftar, catat kegiatan + foto, cetak laporan mingguan.
- **Pembimbing**: memantau catatan harian kapan saja (tanpa verifikasi di app).
- **Admin**: konfirmasi pendaftaran, atur pembimbing, kelola stiker chat, pengaturan cetak.
- **Chat bersama** dengan stiker dan notifikasi push.
- **PWA**: bisa di-install ke layar utama HP.

Teknologi: Next.js (Vercel) · Google Sheets sebagai database · Google Drive untuk foto · Web Push.

## Coba tanpa akun Google (mode demo)

```bash
npm install
JAM_DEMO=1 npm run dev
```

Buka http://localhost:3000. Data contoh tersimpan di memori. Ganti pengguna dengan cookie `jam_demo_as`
(`budi@demo.id` magang, `rina@demo.id` pembimbing, `admin@demo.id` admin, `none` belum login).
Mode demo otomatis mati di Vercel.

## Pasang sungguhan

Ikuti [SETUP.md](SETUP.md), semuanya lewat browser (halaman `/setup` di app).

## Rilis baru dan "Apa yang baru"

Setiap deploy ke Vercel otomatis memunculkan pemberitahuan **"Versi baru tersedia"** di aplikasi (juga di PWA yang terpasang). Setelah pengguna mengetuk **Perbarui**, halaman dimuat ulang dan, kalau ada catatan rilis yang belum pernah ia lihat, muncul jendela **"Apa yang baru"** sekali saja.

Untuk menulis catatan rilis, tambahkan entri di **paling atas** daftar `CHANGELOG` pada `lib/changelog.ts` sebelum deploy:

```ts
{
  id: "2026-12-15",            // unik, pakai tanggal rilis; rilis kedua di hari yang sama: "2026-12-15b"
  tanggal: "15 Desember 2026",
  judul: "Judul singkat",
  poin: ["Kalimat sederhana untuk anak magang dan pembimbing.", "..."],
},
```

Deploy tanpa entri baru (perbaikan kecil) tetap memunculkan "Versi baru tersedia", tetapi tanpa catatan setelahnya. Pengguna baru tidak diberi catatan lama. Service worker dibuat oleh `app/sw.js/route.ts` dari `lib/sw-template.js`, dengan nomor build yang berbeda di setiap deploy.
