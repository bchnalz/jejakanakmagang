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
