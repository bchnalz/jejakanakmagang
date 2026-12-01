import { createECDH, randomBytes } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { configStatus, originOf } from "@/lib/config";
import { getMe } from "@/lib/auth";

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

const CLEAR_STATE = "jam_setup_state=; Path=/api/setup; Max-Age=0";

function fail(msg: string, status = 400) {
  const res = page(
    "Setup gagal",
    `<h1>Setup gagal</h1><div class="warn">${esc(msg)}</div><p><a class="btn" href="/api/setup/start">Ulangi Hubungkan Google Drive</a> <a class="btn btn2" href="/setup">Kembali ke Setup</a></p>`,
    status,
  );
  // A Google login code works only once: forget the state so a reload cannot reuse it.
  res.headers.append("Set-Cookie", CLEAR_STATE);
  return res;
}

function errText(e: unknown): string {
  const g = e as { message?: string; response?: { data?: { error?: string | { message?: string }; error_description?: string } } };
  const d = g?.response?.data;
  if (d) {
    if (typeof d.error === "string") return d.error_description ? `${d.error}: ${d.error_description}` : d.error;
    if (d.error?.message) return d.error.message;
  }
  return g?.message ?? String(e);
}

/** VAPID key pair (P-256), same format as web-push's generateVAPIDKeys. */
function vapidKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  let priv = ecdh.getPrivateKey();
  if (priv.length < 32) priv = Buffer.concat([Buffer.alloc(32 - priv.length), priv]);
  return { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: priv.toString("base64url") };
}

export async function GET(req: Request) {
  try {
    return await handle(req);
  } catch (e) {
    console.error("[setup/callback] unexpected error", e);
    return fail(`Terjadi kesalahan tak terduga: ${errText(e)}. Klik "Ulangi Hubungkan Google Drive". Jika muncul lagi, kirim pesan ini ke pengembang.`, 500);
  }
}

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const s = configStatus();
  // Once the app is connected, only a signed-in admin may connect it again (same rule as /api/setup/start).
  if (s.refreshToken && s.sessionSecret) {
    const me = await getMe().catch(() => null);
    if (me?.user?.peran !== "admin" || me.user.status !== "aktif") {
      return fail("JAM sudah tersambung. Hanya admin yang sudah login yang bisa menghubungkan ulang.", 403);
    }
  }
  if (url.searchParams.get("error")) return fail(`Google membatalkan proses: ${url.searchParams.get("error")}`);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.headers.get("cookie")?.match(/(?:^|;\s*)jam_setup_state=([a-f0-9]+)/)?.[1];
  if (!code || !state || state !== cookieState) {
    return fail("Sesi setup kedaluwarsa atau halaman ini dimuat ulang. Kode login Google hanya bisa dipakai sekali, jadi ulangi Hubungkan Google Drive (jangan refresh halaman hasil).");
  }
  if (!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return fail("NEXT_PUBLIC_GOOGLE_CLIENT_ID atau GOOGLE_CLIENT_SECRET belum terbaca. Cek Environment Variables di Vercel lalu Redeploy.");
  }

  const client = new OAuth2Client(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, `${originOf(req)}/api/setup/callback`);
  let tokens;
  try {
    tokens = (await client.getToken(code)).tokens;
  } catch (e) {
    const t = errText(e);
    console.error("[setup/callback] token exchange failed", t);
    if (t.startsWith("invalid_grant")) {
      return fail("Kode login Google sudah terpakai atau kedaluwarsa (biasanya karena halaman dimuat ulang atau tombol Kembali). Klik \"Ulangi Hubungkan Google Drive\" dan selesaikan sekali jalan.");
    }
    if (t.startsWith("invalid_client") || t.startsWith("unauthorized_client")) {
      return fail(`Client ID / Client secret tidak cocok (${t}). Salin ulang GOOGLE_CLIENT_SECRET dari Google Cloud → Credentials ke Vercel, lalu Redeploy.`);
    }
    if (t.startsWith("redirect_uri_mismatch")) {
      return fail(`Alamat redirect belum terdaftar. Tambahkan ${originOf(req)}/api/setup/callback di Authorized redirect URIs Google Cloud.`);
    }
    return fail(`Gagal menukar kode dari Google: ${t}`);
  }
  if (!tokens.id_token) {
    return fail("Google tidak mengirim data akun (id_token). Ulangi Hubungkan Google Drive dan izinkan semua akses yang diminta.");
  }
  let email = "";
  try {
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID });
    email = ticket.getPayload()?.email?.toLowerCase() ?? "";
  } catch (e) {
    console.error("[setup/callback] id token check failed", e);
    return fail(`Gagal memeriksa akun Google: ${errText(e)}`);
  }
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
    // Reuse what an earlier (failed) attempt already created, so retries make no duplicates.
    const findOrCreate = async (name: string, mimeType: string, parent?: string) => {
      const q = [`name = '${name}'`, `mimeType = '${mimeType}'`, "trashed = false"];
      if (parent) q.push(`'${parent}' in parents`);
      const found = await client.request<{ files?: { id: string }[] }>({
        url: "https://www.googleapis.com/drive/v3/files",
        params: { q: q.join(" and "), fields: "files(id)", orderBy: "createdTime", pageSize: 1 },
      });
      const existing = found.data.files?.[0]?.id;
      if (existing) return existing;
      const made = await client.request<{ id: string }>({
        method: "POST",
        url: "https://www.googleapis.com/drive/v3/files",
        data: { name, mimeType, ...(parent ? { parents: [parent] } : {}) },
      });
      return made.data.id;
    };
    let folderId = process.env.DRIVE_FOLDER_ID ?? "";
    if (!s.driveFolderId) {
      folderId = await findOrCreate("JAM - Jejak Anak Magang", "application/vnd.google-apps.folder");
      values.push(["DRIVE_FOLDER_ID", folderId, "Folder foto JAM di Drive-mu"]);
    }
    if (!s.sheetId) {
      const sheetId = await findOrCreate("JAM - Database", "application/vnd.google-apps.spreadsheet", folderId);
      values.push(["SHEET_ID", sheetId, "Spreadsheet database JAM"]);
    }
  } catch (e) {
    const t = errText(e);
    console.error("[setup/callback] drive create failed", t);
    return fail(`Gagal membuat folder/spreadsheet di Drive: ${t}. Pastikan Google Drive API dan Google Sheets API sudah di-Enable di Google Cloud (APIs & Services → Library).`);
  }
  if (!s.vapid) {
    const k = vapidKeys();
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
  res.headers.append("Set-Cookie", CLEAR_STATE);
  return res;
}
