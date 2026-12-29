# CLAUDE.md

Baca **HANDOFF.md** dulu: isinya ringkasan app JAM, arsitektur, env var, skema data, keputusan, aturan kerja, riwayat PR, dan pekerjaan tertunda.

## Aturan wajib

- **Setiap PR yang mengubah app wajib memperbarui HANDOFF.md di PR yang sama**: tambah baris di "Riwayat PR", perbarui bagian yang berubah (fitur, skema, env, keputusan), perbarui "Pekerjaan tertunda" dan tanggal "Terakhir diperbarui". Tujuannya supaya pemilik bisa pindah ke akun atau agent lain kapan saja tanpa kehilangan konteks.
- Perubahan yang terlihat pengguna: tambah entri di paling atas `lib/changelog.ts`.
- Bahasa Indonesia untuk pemilik dan teks di app.
- Buka PR dan tanyakan persetujuan pemilik sebelum merge.
- Jangan pernah menulis nilai rahasia (env var, token) di repo.
- Sebelum PR: `npm run typecheck`, `npm run build`, `npm run test:absensi` jika menyentuh absensi, dan `npm run test:mirip` jika menyentuh pemeriksa kemiripan.
