// Postgres tables for attendance (Neon). Created automatically the first time the
// app talks to the database (see lib/absensi/store.ts), so there is no SQL to run by hand.
// Every statement is safe to run again. To change a table later, ADD a statement
// at the end (e.g. "alter table ... add column if not exists ...") and bump the
// check in store.ts so existing databases pick it up.
//
// Every table has `instalasi`: other hospital units use the same tables with their
// own area, shifts and people. The server filters every query by installation.

export const SKEMA: string[] = [
  `create table if not exists absensi_pengaturan (
    instalasi    text primary key,
    nama         text not null default '',
    area         jsonb not null,              -- polygon [[lat, lng], ...]
    shift        jsonb not null,              -- [{kode, nama, masuk "HH:MM", pulang "HH:MM", aktif}]
    hari_kerja   smallint check (hari_kerja in (5, 6, 7)),
    diubah_oleh  text not null default '',
    diubah_pada  timestamptz
  )`,
  `create table if not exists absensi (
    id                  uuid primary key default gen_random_uuid(),
    instalasi           text not null,
    user_id             text not null,        -- users.id in the JAM sheet
    tanggal             date not null,        -- date the session (shift) starts, WIB
    shift               text not null,
    jadwal_masuk        timestamptz,          -- schedule copied at check-in: later shift edits don't change old rows
    jadwal_pulang       timestamptz,
    masuk_pada          timestamptz,
    masuk_lat           double precision,
    masuk_lng           double precision,
    masuk_akurasi       real,
    masuk_offline       boolean not null default false,
    pulang_pada         timestamptz,
    pulang_lat          double precision,
    pulang_lng          double precision,
    pulang_akurasi      real,
    pulang_offline      boolean not null default false,
    terlambat_menit     integer not null default 0,
    pulang_cepat_menit  integer not null default 0,
    status              text not null default 'hadir' check (status in ('hadir', 'izin', 'sakit')),
    keterangan          text not null default '',
    dikoreksi           boolean not null default false,
    dibuat_pada         timestamptz not null default now(),
    diubah_pada         timestamptz not null default now(),
    unique (instalasi, user_id, tanggal)    -- one session per intern per day: retries never double
  )`,
  `create index if not exists absensi_tanggal_idx on absensi (instalasi, tanggal)`,
  `create table if not exists absensi_pengajuan (
    id            uuid primary key default gen_random_uuid(),
    instalasi     text not null,
    user_id       text not null,
    tanggal       date not null,
    jenis         text not null check (jenis in ('koreksi', 'izin', 'sakit')),
    shift         text not null default '',
    masuk_jam     text not null default '',
    pulang_jam    text not null default '',
    alasan        text not null default '',
    status        text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
    diajukan_oleh text not null default '',
    diputus_oleh  text not null default '',
    diputus_pada  timestamptz,
    catatan       text not null default '',
    dibuat_pada   timestamptz not null default now()
  )`,
  `create index if not exists absensi_pengajuan_status_idx on absensi_pengajuan (instalasi, status, dibuat_pada desc)`,
  // Audit log: every check-in, check-out, request, decision and settings change, with before/after.
  `create table if not exists absensi_log (
    id            bigint generated always as identity primary key,
    instalasi     text not null,
    user_id       text not null,
    absensi_id    uuid,
    pengajuan_id  uuid,
    aktor_id      text not null,
    aksi          text not null,
    sebelum       jsonb,
    sesudah       jsonb,
    alasan        text not null default '',
    pada          timestamptz not null default now()
  )`,
  `create index if not exists absensi_log_user_idx on absensi_log (instalasi, user_id, pada desc)`,
  // Each intern's assigned shift (set by a mentor or admin). No row = the installation's Normal shift.
  `create table if not exists absensi_shift_user (
    instalasi    text not null,
    user_id      text not null,
    shift        text not null,
    diubah_oleh  text not null default '',
    diubah_pada  timestamptz not null default now(),
    primary key (instalasi, user_id)
  )`,
  // Push notifications already sent for a session (e.g. "jam pulang"): one row per
  // session and kind, so a scheduler that calls twice never sends twice.
  `create table if not exists absensi_notif (
    absensi_id    uuid not null,
    jenis         text not null,
    instalasi     text not null,
    user_id       text not null,
    dikirim_pada  timestamptz not null default now(),
    primary key (absensi_id, jenis)
  )`,
];
