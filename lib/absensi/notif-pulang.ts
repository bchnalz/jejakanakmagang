import "server-only";
import { all } from "../db";
import { mauNotif } from "../notif";
import { pushEnabled, pushToUsers } from "../push";
import { jamWib } from "./jadwal";
import { klaimNotif, sesiLewatPulang } from "./store";

/** A session is reminded only within this long after its check-out time (a late scheduler visit doesn't nag hours later). */
export const NOTIF_PULANG_MENIT = 60;
const JENIS = "pulang";

/**
 * One scheduler visit (cron-job.org, every 5 minutes): interns whose shift has just
 * ended and who have not slid "Pulang" get one vibrating push. Each session is claimed
 * in absensi_notif before sending, so overlapping or repeated visits never send twice.
 * Uses the schedule copied at check-in, so Friday/Saturday hours count as they were that day.
 */
export async function kirimNotifPulang(now = new Date()) {
  if (!pushEnabled()) return { terkirim: 0, ket: "push belum diatur" };
  const dari = new Date(now.getTime() - NOTIF_PULANG_MENIT * 60_000);
  const sesi = await sesiLewatPulang(dari, now, JENIS);
  if (!sesi.length) return { terkirim: 0 };
  const users = new Map((await all("users", true)).map((u) => [u.id, u]));
  const target = sesi.filter((s) => {
    const u = users.get(s.user_id);
    return u && u.status === "aktif" && mauNotif(u, "pulang");
  });
  // Sessions of people who switched this off are claimed too, so they are not checked again.
  const diklaim = new Set(await klaimNotif(sesi, JENIS));
  let terkirim = 0;
  for (const s of target) {
    if (!diklaim.has(s.id)) continue;
    await pushToUsers(
      {
        title: "Sudah jam pulang ⏰",
        body: `Jadwal pulang ${jamWib(s.jadwal_pulang)}. Jangan lupa geser Pulang di JAM sebelum meninggalkan area.`,
        url: "/absensi",
        tag: `pulang-${s.id}`,
        getar: [400, 150, 400, 150, 400],
        tetap: true,
      },
      [s.user_id],
    );
    terkirim++;
  }
  return { terkirim };
}
