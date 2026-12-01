import "server-only";
import { webpushLib } from "./webpush";
import { all, remove } from "./db";
import { env } from "./env";

let configured = false;

export function pushEnabled() {
  return !!(env.vapidPublic && env.vapidPrivate);
}

/** Send a push notification to every subscription except those of `exceptUserId`. */
export async function pushToAll(payload: { title: string; body: string; url: string }, exceptUserId?: string) {
  if (!pushEnabled()) return;
  if (!configured) {
    webpushLib().setVapidDetails(env.vapidSubject, env.vapidPublic, env.vapidPrivate);
    configured = true;
  }
  const subs = (await all("notif")).filter((s) => s.user_id !== exceptUserId);
  const body = JSON.stringify(payload);
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpushLib().sendNotification(JSON.parse(s.langganan), body, { TTL: 60 * 60 });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await remove("notif", s.id).catch(() => {});
      }
    }),
  );
}
