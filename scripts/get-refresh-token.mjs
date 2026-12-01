// Sekali jalan: login sebagai pemilik app, lalu buat spreadsheet + folder Drive JAM.
// Pemakaian:
//   NEXT_PUBLIC_GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... npm run setup:token
import http from "node:http";
import { OAuth2Client } from "google-auth-library";

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Isi dulu NEXT_PUBLIC_GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET (lihat SETUP.md).");
  process.exit(1);
}

const PORT = 53682;
const redirectUri = `http://localhost:${PORT}/oauth2callback`;
const client = new OAuth2Client(clientId, clientSecret, redirectUri);
const url = client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  // drive.file = app hanya bisa menyentuh file/folder yang dibuatnya sendiri.
  scope: ["https://www.googleapis.com/auth/drive.file"],
});

console.log("\n1) Buka link ini di browser, login dengan akun Google PEMILIK (akun yang Drive-nya dipakai):\n");
console.log(url + "\n");

const code = await new Promise((resolve) => {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, redirectUri);
    if (u.pathname !== "/oauth2callback") return res.end();
    res.end("Berhasil! Kembali ke terminal.");
    server.close();
    resolve(u.searchParams.get("code"));
  });
  server.listen(PORT);
});

const { tokens } = await client.getToken(code);
client.setCredentials(tokens);
if (!tokens.refresh_token) {
  console.error("Tidak dapat refresh token. Cabut akses app di https://myaccount.google.com/permissions lalu ulangi.");
  process.exit(1);
}

async function api(method, url, body) {
  const r = await client.request({ method, url, data: body });
  return r.data;
}

console.log("2) Membuat folder Drive dan spreadsheet JAM…");
const folder = await api("POST", "https://www.googleapis.com/drive/v3/files", {
  name: "JAM - Jejak Anak Magang",
  mimeType: "application/vnd.google-apps.folder",
});
const sheet = await api("POST", "https://www.googleapis.com/drive/v3/files", {
  name: "JAM - Database",
  mimeType: "application/vnd.google-apps.spreadsheet",
  parents: [folder.id],
});

console.log("\nSelesai. Salin ke Environment Variables di Vercel:\n");
console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
console.log(`SHEET_ID=${sheet.id}`);
console.log(`DRIVE_FOLDER_ID=${folder.id}\n`);
console.log(`Spreadsheet: https://docs.google.com/spreadsheets/d/${sheet.id}`);
console.log(`Folder:      https://drive.google.com/drive/folders/${folder.id}\n`);
