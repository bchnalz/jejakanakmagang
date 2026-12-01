// Types for lib/antrean-core.js (plain JS so the service worker can use it too).

export type DataKegiatan = {
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan: string;
  kategori: string;
  uraian: string;
};

export type FotoAntre = { id: string; blob: Blob };

export type StatusAntre = "menunggu" | "mengirim" | "gagal" | "konflik" | "login";

export type EntriAntre = {
  /** The activity's id: made on the device for a new one, the existing id for an edit. */
  key: string;
  op: "baru" | "ubah";
  pemilik: string;
  data: DataKegiatan;
  /** For edits: diubah_pada of the copy the edit started from. */
  base?: string;
  /** Overwrite the newer copy on the server (chosen after a conflict). */
  timpa?: boolean;
  fotos: FotoAntre[];
  /** Number of photos the entry already had on the server (edits). */
  fotoLama?: number;
  status: StatusAntre;
  pesan?: string;
  percobaan?: number;
  berikutnya?: number;
  mulai?: number;
  tersimpan?: boolean;
  diubahServer?: string;
  server?: (DataKegiatan & { diubah_pada: string }) | null;
  terhapus?: boolean;
  dibuat: number;
  diubah?: number;
};

export const ANTREAN_DB: string;
export const ANTREAN_STORE: string;
export const ANTREAN_KANAL: string;
export const ANTREAN_SYNC_TAG: string;

export function daftarAntrean(): Promise<EntriAntre[]>;
export function ambilAntrean(key: string): Promise<EntriAntre | undefined>;
export function simpanAntrean(entry: EntriAntre): Promise<void>;
export function hapusAntrean(key: string): Promise<void>;
export function kosongkanAntrean(): Promise<void>;
export function idBaru(): string;

export type HasilKirim = "terkirim" | "menunggu" | "berhenti";
export function kirimSatu(key: string, opsi?: { onLangkah?: (s: string) => void }): Promise<HasilKirim>;
export function kirimKunci(key: string, opsi?: { onLangkah?: (s: string) => void }): Promise<HasilKirim>;
export function kirimSemua(opsi?: { pemilik?: string; paksa?: boolean }): Promise<{ terkirim: number; sibuk: boolean }>;
