# Setup JAM (sekali saja, ±20 menit)

Yang dibutuhkan: akun Google pemilik (Drive-nya dipakai untuk foto), akun Vercel, dan Node.js 20+ di komputer.

## 1. Google Cloud

1. Buka https://console.cloud.google.com → buat project baru, misalnya **JAM**.
2. **APIs & Services → Library**: aktifkan **Google Drive API** dan **Google Sheets API**.
3. **APIs & Services → OAuth consent screen**:
   - User type: **External**. Isi nama app (JAM) dan email.
   - Branding: isi **App home page** `https://NAMA-APP.vercel.app`, **Privacy policy** `https://NAMA-APP.vercel.app/privacy`, dan **Authorized domains** `NAMA-APP.vercel.app` (ganti NAMA-APP dengan alamat Vercel-mu; isi tanpa `https://`).
   - Scopes: tambahkan `.../auth/drive.file`.
   - Setelah selesai, klik **Publish app** (status *In production*).
     Ini penting: kalau masih *Testing*, token akses kedaluwarsa tiap 7 hari dan upload foto berhenti.
     Google akan menampilkan peringatan "app belum diverifikasi" saat kamu login di langkah 2; pilih *Advanced → Go to JAM*. Itu aman karena app-nya milikmu sendiri.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized JavaScript origins: `http://localhost:3000` dan nanti alamat Vercel-mu, misalnya `https://jam-magang.vercel.app`
   - Authorized redirect URIs: `http://localhost:53682/oauth2callback`
   - Simpan **Client ID** dan **Client secret**.

## 2. Buat token, spreadsheet, dan folder Drive

Di komputer:

```bash
git clone https://github.com/bchnalz/jejakanakmagang
cd jejakanakmagang
npm install
NEXT_PUBLIC_GOOGLE_CLIENT_ID=xxx GOOGLE_CLIENT_SECRET=yyy npm run setup:token
npm run setup:vapid
```

`setup:token` membuka login Google (pakai akun pemilik), lalu otomatis membuat folder **JAM - Jejak Anak Magang** dan spreadsheet **JAM - Database** di Drive-mu. Catat semua nilai yang dicetak di terminal.
Tab-tab spreadsheet (`users`, `kegiatan`, `foto`, `chat`, `stiker`, `notif`, `pengaturan`) dibuat otomatis saat app pertama kali dipakai.

App hanya punya akses `drive.file`: ia hanya bisa membuka file dan folder yang dibuatnya sendiri, bukan seluruh Drive-mu.

## 3. Vercel

1. https://vercel.com/new → import repo **jejakanakmagang**.
2. Isi **Environment Variables** (lihat `.env.example`):

| Nama | Isi |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Client ID dari langkah 1 |
| `GOOGLE_CLIENT_SECRET` | Client secret dari langkah 1 |
| `GOOGLE_REFRESH_TOKEN` | dari `setup:token` |
| `SHEET_ID` | dari `setup:token` |
| `DRIVE_FOLDER_ID` | dari `setup:token` |
| `SESSION_SECRET` | string acak panjang (misalnya hasil `openssl rand -base64 32`) |
| `ADMIN_EMAILS` | email admin, pisahkan koma |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | dari `setup:vapid` |
| `VAPID_PRIVATE_KEY` | dari `setup:vapid` |
| `VAPID_SUBJECT` | `mailto:emailmu@gmail.com` |

3. Deploy. Lalu tambahkan alamat Vercel-nya ke **Authorized JavaScript origins** di langkah 1.4.

## 4. Mulai pakai

1. Buka app, **Masuk dengan Google** memakai email yang ada di `ADMIN_EMAILS`, isi formulir: akunmu langsung aktif sebagai admin.
2. Bagikan link app ke pembimbing dan anak magang. Mereka mendaftar sendiri, lalu kamu setujui di menu **Admin**.
3. Di **Admin → Pengaturan**, isi nama instansi (untuk kop laporan), ukuran cetak (B5/A4), dan hari kerja.
4. Di **Admin → Stiker chat**, unggah stiker (PNG/WebP transparan, 512×512 px).

## Batasan yang perlu diketahui

- Chat diperbarui tiap ±5 detik (Sheets bukan database realtime).
- Notifikasi di iPhone hanya jalan jika JAM sudah di-install ke layar utama (iOS 16.4+).
- Ukuran foto diperkecil otomatis ke maks. 1600 px sebelum diunggah.
