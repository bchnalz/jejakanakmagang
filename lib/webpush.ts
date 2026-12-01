import * as mod from "web-push";

type WebPush = typeof import("web-push");

/**
 * web-push is CommonJS. Depending on how the bundle loads it, its functions sit
 * on the module itself or under `default`. Pick whichever has them.
 */
export function webpushLib(): WebPush {
  const m = mod as unknown as WebPush & { default?: WebPush };
  if (typeof m.sendNotification === "function") return m;
  if (m.default && typeof m.default.sendNotification === "function") return m.default;
  throw new Error("Paket web-push tidak bisa dimuat");
}
