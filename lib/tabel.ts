// Table and column names of the JAM data. Shared by the Google Sheets store and the
// Postgres (Neon) store, so both keep exactly the same rows. No server-only import:
// scripts and tests can use it too.

/**
 * One table per key, with its columns in order. In Google Sheets each is a tab
 * (row 1 = column names); in Postgres each is a table with the same name.
 * The app sees every value as a plain string either way.
 */
export const TABLES = {
  users: [
    "id", "email", "nama", "peran", "pembimbing_id", "sekolah", "jurusan",
    "tgl_mulai", "tgl_selesai", "status", "foto_url", "didaftar_pada",
    "disetujui_oleh", "disetujui_pada",
    // Added later, at the END so existing rows keep lining up.
    "foto_drive_id",
    // Notification kinds this person switched off, comma separated (see lib/notif.ts).
    "notif_mati",
    // Hospital unit (absensi area, shifts and data are per installation). Empty = default.
    "instalasi",
  ],
  kegiatan: [
    "id", "user_id", "tanggal", "jam_mulai", "jam_selesai", "uraian",
    "kategori", "dibuat_pada", "diubah_pada",
    // Added later: new columns go at the END so rows already in the sheet keep lining up.
    "ruangan",
  ],
  foto: [
    "id", "kegiatan_id", "user_id", "drive_file_id", "keterangan", "urutan",
    "dibuat_pada",
  ],
  chat: ["id", "user_id", "tipe", "isi", "stiker_id", "dikirim_pada"],
  stiker: ["id", "nama", "drive_file_id", "urutan", "aktif"],
  notif: ["id", "user_id", "endpoint", "langganan", "dibuat_pada"],
  pengaturan: ["kunci", "nilai"],
  // Perpustakaan: works by interns, kept as learning material for later cohorts.
  karya: [
    "id", "user_id", "judul", "jenis", "kategori", "angkatan", "ringkasan", "isi",
    "youtube_id", "status", "catatan_tinjau", "ditinjau_oleh", "ditinjau_pada",
    "persetujuan_pada", "dibuat_pada", "diubah_pada",
    // Added later, at the END. Public page: the author's consent ("ya") and the admin's choice ("ya").
    "izin_publik", "tampil_publik", "publik_oleh", "publik_pada",
  ],
  karya_gambar: ["id", "karya_id", "user_id", "drive_file_id", "urutan", "dibuat_pada"],
  // Mentor notes and "sudah dibaca" marks on one intern's day. No approval workflow:
  // the signature stays in the paper logbook.
  catatan: ["id", "magang_id", "tanggal", "penulis_id", "jenis", "isi", "dibuat_pada"],
} as const;

export type Table = keyof typeof TABLES;
export type Row<T extends Table> = Record<(typeof TABLES)[T][number], string>;

export type User = Row<"users">;
export type Kegiatan = Row<"kegiatan">;
export type Foto = Row<"foto">;
export type Chat = Row<"chat">;
export type Stiker = Row<"stiker">;
export type Notif = Row<"notif">;
export type Karya = Row<"karya">;
export type KaryaGambar = Row<"karya_gambar">;
export type Catatan = Row<"catatan">;

