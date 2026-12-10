import "server-only";
import { webpushLib } from "./webpush";
import { all, remove } from "./db";
import { env } from "./env";

let configured = false;

export function pushEnabled() {
  return !!(env.vapidPublic && env.vapidPrivate);
}

/** `getar`: vibration pattern in ms (Android; iPhone follows its own settings). `tetap`: stays on screen until tapped. */
type Payload = { title: string; body: string; url: string; tag?: string; getar?: number[]; tetap?: boolean };

/** Send a push notification to every subscription except those of `exceptUserId`. */
export function pushToAll(payload: Payload, exceptUserId?: string) {
  return pushWhere(payload, (userId) => userId !== exceptUserId);
}

/** Send a push notification only to the given users (e.g. the admins). */
export function pushToUsers(payload: Payload, userIds: string[]) {
  const ids = new Set(userIds);
  return pushWhere(payload, (userId) => ids.has(userId));
}

async function pushWhere(payload: Payload, keep: (userId: string) => boolean) {
  if (!pushEnabled()) return;
  if (!configured) {
    webpushLib().setVapidDetails(env.vapidSubject, env.vapidPublic, env.vapidPrivate);
    configured = true;
  }
  const subs = (await all("notif")).filter((s) => keep(s.user_id));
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
