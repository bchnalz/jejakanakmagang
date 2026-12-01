function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Environment variable ${name} belum diisi. Lihat SETUP.md.`);
  return v;
}

export const env = {
  get clientId() { return req("NEXT_PUBLIC_GOOGLE_CLIENT_ID"); },
  get clientSecret() { return req("GOOGLE_CLIENT_SECRET"); },
  get refreshToken() { return req("GOOGLE_REFRESH_TOKEN"); },
  get sheetId() { return req("SHEET_ID"); },
  get driveFolderId() { return req("DRIVE_FOLDER_ID"); },
  get sessionSecret() { return req("SESSION_SECRET"); },
  get adminEmails() {
    return (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  },
  get vapidPublic() { return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""; },
  get vapidPrivate() { return process.env.VAPID_PRIVATE_KEY ?? ""; },
  get vapidSubject() { return process.env.VAPID_SUBJECT ?? "mailto:admin@example.com"; },
};
