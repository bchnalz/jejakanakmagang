import Link from "next/link";
import { headers } from "next/headers";
import { configStatus, isConfigured } from "@/lib/config";
import { getMe } from "@/lib/auth";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Setup", robots: { index: false } };

function Item({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex gap-3 py-2">
      <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${ok ? "bg-mint text-teal" : "bg-blush text-teal-700"}`}>{ok ? "✓" : "!"}</span>
      <div>
        <code className="text-sm font-semibold">{label}</code>
        <p className="text-xs text-muted">{hint}</p>
      </div>
    </li>
  );
}

export default async function Setup() {
  const s = configStatus();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const done = isConfigured();
  const ready = s.clientId && s.clientSecret && s.adminEmails;
  // After setup, the details (and the reconnect button) are only for a signed-in admin.
  const me = done ? await getMe().catch(() => null) : null;
  const locked = done && !(me?.user?.peran === "admin" && me.user.status === "aktif");

  if (locked) {
    return (
      <main className="mx-auto max-w-xl px-5 py-8">
        <Logo />
        <section className="card mt-6 p-5">
          <h1 className="text-xl font-extrabold text-teal">Setup selesai ✓</h1>
          <p className="mt-1 text-sm text-muted">JAM sudah siap dipakai. Halaman ini hanya bisa dibuka admin.</p>
          <Link href="/" className="btn-primary mt-4">Buka JAM</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-8">
      <Logo />
      <h1 className="mt-6 text-2xl font-extrabold text-teal">Setup JAM</h1>
      <p className="text-sm text-muted">Semua lewat browser: Google Cloud, Vercel, dan halaman ini.</p>

      {done && (
        <section className="card mt-5 p-5">
          <h2 className="font-bold text-teal">Setup selesai ✓</h2>
          <p className="mt-1 text-sm text-muted">JAM sudah tersambung ke Google Sheets dan Drive.</p>
          <Link href="/" className="btn-primary mt-4">Buka JAM</Link>
        </section>
      )}

      <section className="card mt-5 p-5">
        <h2 className="font-bold text-teal">1. Isi di Vercel (Settings → Environment Variables)</h2>
        <ul className="mt-2 divide-y divide-teal/10">
          <Item ok={s.clientId} label="NEXT_PUBLIC_GOOGLE_CLIENT_ID" hint="Client ID dari Google Cloud → Credentials" />
          <Item ok={s.clientSecret} label="GOOGLE_CLIENT_SECRET" hint="Client secret dari Google Cloud → Credentials" />
          <Item ok={s.adminEmails} label="ADMIN_EMAILS" hint="Gmail admin, pisahkan koma jika lebih dari satu" />
        </ul>
        <p className="mt-2 text-xs text-muted">Setelah menambah variabel, lakukan Redeploy di Vercel agar terbaca.</p>
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-bold text-teal">2. Daftarkan alamat ini di Google Cloud</h2>
        <p className="mt-1 text-sm text-muted">Credentials → OAuth client → edit:</p>
        <dl className="mt-3 space-y-3 text-sm">
          <div>
            <dt className="label">Authorized JavaScript origins</dt>
            <dd><code className="block break-all rounded-lg bg-mint-50 px-3 py-2">{origin}</code></dd>
          </div>
          <div>
            <dt className="label">Authorized redirect URIs</dt>
            <dd><code className="block break-all rounded-lg bg-mint-50 px-3 py-2">{origin}/api/setup/callback</code></dd>
          </div>
        </dl>
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-bold text-teal">3. Hubungkan Google Drive</h2>
        <p className="mt-1 text-sm text-muted">
          Login dengan Gmail admin. JAM akan membuat folder <b>JAM - Jejak Anak Magang</b> dan spreadsheet <b>JAM - Database</b> di Drive-mu,
          lalu menampilkan nilai yang perlu kamu salin ke Vercel.
        </p>
        <ul className="mt-2 divide-y divide-teal/10">
          <Item ok={s.refreshToken} label="GOOGLE_REFRESH_TOKEN" hint="Akses app ke Drive" />
          <Item ok={s.driveFolderId} label="DRIVE_FOLDER_ID" hint="Folder foto" />
          <Item ok={s.sheetId} label="SHEET_ID" hint="Spreadsheet database" />
          <Item ok={s.sessionSecret} label="SESSION_SECRET" hint="Kunci sesi login" />
          <Item ok={s.vapid} label="VAPID (notifikasi)" hint="Kunci notifikasi chat" />
        </ul>
        {ready ? (
          <a href="/api/setup/start" className="btn-accent mt-4 w-full">{done ? "Hubungkan ulang (khusus admin)" : "Hubungkan Google Drive"}</a>
        ) : (
          <p className="mt-4 rounded-xl bg-blush px-4 py-3 text-sm">Lengkapi langkah 1 dulu, lalu Redeploy.</p>
        )}
      </section>

      <section className="mt-4 rounded-2xl bg-teal-50 p-4 text-xs text-muted">
        <div className="font-semibold text-teal">Info deployment (untuk cek project/env yang benar)</div>
        <div>Environment: <b>{process.env.VERCEL_ENV ?? "lokal"}</b></div>
        <div>Domain produksi project ini: <b>{process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "-"}</b></div>
        <div>Commit: <b>{(process.env.VERCEL_GIT_COMMIT_SHA ?? "-").slice(0, 7)}</b></div>
        <div>
          Variabel JAM yang terbaca:{" "}
          <b>{Object.keys(process.env).filter((k) => /GOOGLE|ADMIN|SESSION|SHEET|DRIVE|VAPID/.test(k)).sort().join(", ") || "tidak ada"}</b>
        </div>
      </section>

      <p className="mt-6 text-center text-xs text-muted">
        Panduan lengkap: <a className="underline" href="https://github.com/bchnalz/jejakanakmagang/blob/main/SETUP.md">SETUP.md</a>
      </p>
    </main>
  );
}
