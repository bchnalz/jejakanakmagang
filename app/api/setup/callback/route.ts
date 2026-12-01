import { randomBytes } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import webpush from "web-push";
import { configStatus, originOf } from "@/lib/config";

export const dynamic = "force-dynamic";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} · JAM</title>
<style>
body{margin:0;background:#f9fcfb;color:#0f2a2f;font-family:system-ui,-apple-system,sans-serif;line-height:1.5}
main{max-width:720px;margin:0 auto;padding:24px 16px 48px}
h1{color:#0f4953;font-size:22px;margin:0 0 4px}
.card{background:#fff;border-radius:16px;padding:20px;margin-top:16px;box-shadow:0 8px 24px -12px rgba(15,73,83,.25)}
.warn{background:#ffcfd2;border-radius:12px;padding:12px 14px;font-size:14px;margin-top:16px}
.row{margin-top:14px}
.k{font-size:12px;font-weight:700;letter-spacing:.04em;color:#0f4953}
.v{display:flex;gap:8px;margin-top:4px}
.v input{flex:1;min-width:0;font:13px ui-monospace,monospace;padding:10px;border:1px solid #cfe3e1;border-radius:10px;background:#e9fbf8}
button,.btn{border:0;border-radius:999px;background:#0f4953;color:#fff;font-weight:700;padding:10px 16px;cursor:pointer;text-decoration:none;display:inline-block}
.btn2{background:#f98e6e}
ol{padding-left:20px} li{margin:6px 0} a{color:#0f4953}
</style></head><body><main>${body}</main>
<script>document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{const i=document.getElementById(b.dataset.copy);navigator.clipboard.writeText(i.value);b.textContent='Tersalin ✓';setTimeout(()=>b.textContent='Salin',1500)})</script>
</body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

function fail(msg: string) {
  return page("Setup gagal", `<h1>Setup gagal</h1><div class="warn">${esc(msg)}</div><p><a class="btn" href="/setup">Kembali ke Setup</a></p>`, 400);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const s = configStatus();
  if (url.searchParams.get("error")) return fail(`Google membatalkan proses: ${url.searchParams.get("error")}`);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.headers.get("cookie")?.match(/(?:^|;\s*)jam_setup_state=([a-f0-9]+)/)?.[1];
  if (!code || !state || state !== cookieState) return fail("Sesi setup kedaluwarsa. Ulangi dari halaman Setup.");

  const client = new OAuth2Client(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, `${originOf(req)}/api/setup/callback`);
  let tokens;
  try {
    tokens = (await client.getToken(code)).tokens;
  } catch (e) {
    return fail(`Gagal menukar kode dari Google: ${(e as Error).message}`);
  }
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token!, audience: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID });
  const email = ticket.getPayload()?.email?.toLowerCase() ?? "";
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!admins.includes(email)) {
    return fail(`Akun ${email} tidak ada di ADMIN_EMAILS. Login dengan akun admin, atau tambahkan email ini ke ADMIN_EMAILS di Vercel lalu redeploy.`);
  }
  const granted = (tokens.scope ?? "").split(" ");
  if (!granted.includes("https://www.googleapis.com/auth/drive.file")) {
    return fail(
      "Izin Google Drive belum diberikan. Di layar izin Google, centang kotak \"See, edit, create, and delete only the specific Google Drive files you use with this app\" (atau \"Pilih semua\"), lalu lanjutkan. Klik Kembali ke Setup dan ulangi Hubungkan Google Drive.",
    );
  }
  if (!tokens.refresh_token) {
    return fail("Google tidak memberi refresh token. Buka https://myaccount.google.com/permissions, hapus akses JAM, lalu ulangi setup.");
  }
  client.setCredentials(tokens);

  const values: [string, string, string][] = [["GOOGLE_REFRESH_TOKEN", tokens.refresh_token, "Akses app ke Drive-mu (rahasia)"]];
  try {
    let folderId = process.env.DRIVE_FOLDER_ID ?? "";
    if (!s.driveFolderId) {
      const f = await client.request<{ id: string }>({
        method: "POST",
        url: "https://www.googleapis.com/drive/v3/files",
        data: { name: "JAM - Jejak Anak Magang", mimeType: "application/vnd.google-apps.folder" },
      });
      folderId = f.data.id;
      values.push(["DRIVE_FOLDER_ID", folderId, "Folder foto JAM di Drive-mu"]);
    }
    if (!s.sheetId) {
      const sh = await client.request<{ id: string }>({
        method: "POST",
        url: "https://www.googleapis.com/drive/v3/files",
        data: { name: "JAM - Database", mimeType: "application/vnd.google-apps.spreadsheet", parents: [folderId] },
      });
      values.push(["SHEET_ID", sh.data.id, "Spreadsheet database JAM"]);
    }
  } catch (e) {
    return fail(`Gagal membuat folder/spreadsheet di Drive: ${(e as Error).message}. Pastikan Google Drive API sudah diaktifkan di Google Cloud.`);
  }
  if (!s.vapid) {
    const k = webpush.generateVAPIDKeys();
    values.push(["NEXT_PUBLIC_VAPID_PUBLIC_KEY", k.publicKey, "Kunci notifikasi (publik)"]);
    values.push(["VAPID_PRIVATE_KEY", k.privateKey, "Kunci notifikasi (rahasia)"]);
    values.push(["VAPID_SUBJECT", `mailto:${email}`, "Kontak untuk layanan notifikasi"]);
  }
  if (!s.sessionSecret) values.push(["SESSION_SECRET", randomBytes(32).toString("base64url"), "Kunci sesi login (rahasia)"]);

  const rows = values
    .map(
      ([k, v, d], i) => `<div class="row"><div class="k">${k}</div><div style="font-size:12px;color:#5b7378">${esc(d)}</div>
<div class="v"><input id="v${i}" readonly value="${esc(v)}" onclick="this.select()"><button data-copy="v${i}">Salin</button></div></div>`,
    )
    .join("");

  const res = page(
    "Setup: salin ke Vercel",
    `<h1>Hampir selesai ✓</h1>
<p>Drive <b>${esc(email)}</b> sudah tersambung. Salin nilai di bawah ke Vercel.</p>
<div class="warn"><b>Halaman ini hanya tampil sekali.</b> Jangan tutup sebelum semua nilai tersalin. Nilai ini rahasia: jangan dibagikan.</div>
<div class="card">${rows}</div>
<div class="card"><b>Langkah berikutnya</b><ol>
<li>Buka Vercel → project JAM → <b>Settings → Environment Variables</b>.</li>
<li>Tambahkan setiap nama dan nilai di atas (klik <i>Salin</i>, tempel ke kolom <i>Value</i>), lalu <b>Save</b>.</li>
<li>Buka tab <b>Deployments</b> → titik tiga di deployment teratas → <b>Redeploy</b>.</li>
<li>Setelah selesai, buka <a href="/">${esc(originOf(req))}</a> dan masuk dengan Google memakai ${esc(email)}.</li>
</ol></div>`,
  );
  res.headers.append("Set-Cookie", "jam_setup_state=; Path=/api/setup; Max-Age=0");
  return res;
}
