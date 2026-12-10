// Notification kinds a person can switch off in Profil. Device-level push (on/off per
// browser) stays in PushToggle; these choose WHICH messages reach someone at all.
export const NOTIF = {
  pengingat: { label: "Pengingat isi kegiatan", info: "Sore hari, kalau kegiatan hari itu belum diisi.", untuk: ["magang"] },
  pulang: { label: "Pengingat jam pulang", info: "Saat jam pulang shift-mu tiba dan kamu belum geser Pulang. HP bergetar (di Android).", untuk: ["magang"] },
  catatan: { label: "Catatan dari pembimbing", info: "Saat pembimbing menulis catatan di kegiatanmu.", untuk: ["magang"] },
  ringkasan: { label: "Ringkasan mingguan", info: "Senin pagi: siapa yang sudah lengkap dan siapa yang belum minggu lalu.", untuk: ["pembimbing", "admin"] },
} as const;

export type NotifJenis = keyof typeof NOTIF;

export const isNotifJenis = (k: string): k is NotifJenis => Object.hasOwn(NOTIF, k);

export function notifMati(u: { notif_mati?: string }): Set<string> {
  return new Set((u.notif_mati ?? "").split(",").map((s) => s.trim()).filter(Boolean));
}

export function mauNotif(u: { notif_mati?: string }, jenis: NotifJenis): boolean {
  return !notifMati(u).has(jenis);
}

export function jenisUntuk(peran: string): NotifJenis[] {
  return (Object.keys(NOTIF) as NotifJenis[]).filter((k) => (NOTIF[k].untuk as readonly string[]).includes(peran));
}
