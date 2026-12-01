// Which environment variables are filled in. Used to route a fresh deploy to /setup.
export function configStatus() {
  const has = (k: string) => !!process.env[k];
  return {
    clientId: has("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),
    clientSecret: has("GOOGLE_CLIENT_SECRET"),
    adminEmails: has("ADMIN_EMAILS"),
    sessionSecret: has("SESSION_SECRET"),
    refreshToken: has("GOOGLE_REFRESH_TOKEN"),
    sheetId: has("SHEET_ID"),
    driveFolderId: has("DRIVE_FOLDER_ID"),
    vapid: has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && has("VAPID_PRIVATE_KEY"),
  };
}

export function isConfigured() {
  if (process.env.JAM_DEMO === "1" && !process.env.VERCEL) return true;
  const s = configStatus();
  return s.clientId && s.clientSecret && s.sessionSecret && s.refreshToken && s.sheetId && s.driveFolderId;
}

/** Public origin of this deployment (works behind Vercel's proxy). */
export function originOf(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return new URL(req.url).origin;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto.split(",")[0]}://${host}`;
}
