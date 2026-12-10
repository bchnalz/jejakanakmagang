import "server-only";
import { Readable } from "node:stream";
import { authReady, getDrive } from "./google";
import { env } from "./env";
import { DEMO, demoImage } from "./demo";
import { HttpError } from "./http-error";

const FOLDER = "application/vnd.google-apps.folder";
const folderCache = new Map<string, string>();

// ---- Drive errors ---------------------------------------------------------
// Before this, any Drive failure became a bare 500, which the phone shows as
// "Server sedang sibuk" forever. Now short hiccups are retried here, and the
// rest become a clear message (and a 503 so the offline queue keeps the photo).

type InfoGalat = { status: number; alasan: string; pesan: string };

function infoGalat(e: unknown): InfoGalat {
  const x = e as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
    errors?: { reason?: string }[];
    response?: { status?: number; data?: { error?: unknown } };
  };
  const status = Number(x?.response?.status ?? x?.status ?? x?.code) || 0;
  const dataErr = x?.response?.data?.error;
  const alasan =
    x?.errors?.[0]?.reason ??
    (typeof dataErr === "string" ? dataErr : (dataErr as { errors?: { reason?: string }[] } | undefined)?.errors?.[0]?.reason) ??
    (typeof x?.code === "string" ? x.code : "");
  return { status, alasan: String(alasan ?? ""), pesan: String(x?.message ?? "") };
}

const SEMENTARA = new Set(["rateLimitExceeded", "userRateLimitExceeded", "backendError", "internalError", "ECONNRESET", "ETIMEDOUT", "EAI_AGAIN", "ECONNREFUSED", "ENOTFOUND", "UND_ERR_SOCKET"]);

function sementara(g: InfoGalat) {
  return g.status === 429 || g.status >= 500 || SEMENTARA.has(g.alasan);
}

/** Turns a Drive/Google error into a message an intern (and the admin) can act on. */
export function galatDrive(e: unknown): HttpError {
  if (e instanceof HttpError) return e;
  const g = infoGalat(e);
  if (g.alasan === "invalid_grant" || /invalid_grant/.test(g.pesan) || g.status === 401) {
    return new HttpError(503, "Akses JAM ke Google Drive terputus. Admin perlu menyambungkan ulang lewat halaman /setup. Foto tetap tersimpan di HP dan dikirim otomatis setelah itu.");
  }
  if (g.alasan === "storageQuotaExceeded" || /quota/i.test(g.pesan) && /storage/i.test(g.pesan)) {
    return new HttpError(503, "Penyimpanan Google Drive pemilik JAM penuh. Beri tahu admin. Foto tetap tersimpan di HP.");
  }
  if (sementara(g)) {
    return new HttpError(503, "Google Drive sedang sibuk. Foto dicoba lagi otomatis.");
  }
  return new HttpError(503, "Gagal menyimpan ke Google Drive. Dicoba lagi otomatis.");
}

const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs a Drive call, retrying short hiccups (rate limit, 5xx, dropped connection) with backoff. */
async function cobaDrive<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const jeda = [600, 1800, 4000];
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const g = infoGalat(e);
      if (i < jeda.length && sementara(g)) {
        await tidur(jeda[i] + Math.floor(Math.random() * 400));
        continue;
      }
      console.error(`[drive] ${label} gagal (status ${g.status || "-"}, ${g.alasan || "-"}): ${g.pesan}`);
      throw e;
    }
  }
}

async function driveApi() {
  await authReady();
  return getDrive();
}

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/** Find or create a sub-folder by name under a parent folder. */
export async function folder(parentId: string, name: string): Promise<string> {
  const key = `${parentId}/${name}`;
  const hit = folderCache.get(key);
  if (hit) return hit;
  const api = await driveApi();
  const found = await cobaDrive("cari folder", () => api.files.list({
    q: `name='${esc(name)}' and '${parentId}' in parents and mimeType='${FOLDER}' and trashed=false`,
    fields: "files(id)",
    pageSize: 1,
  }));
  let id = found.data.files?.[0]?.id;
  if (!id) {
    const created = await cobaDrive("buat folder", () => api.files.create({
      requestBody: { name, mimeType: FOLDER, parents: [parentId] },
      fields: "id",
    }));
    id = created.data.id!;
  }
  folderCache.set(key, id);
  return id;
}

/** Folder path under the root JAM folder, e.g. ["Budi", "Minggu 2026-12-01"]. */
export async function folderPath(parts: string[]): Promise<string> {
  if (DEMO) return "demo";
  try {
    let id = env.driveFolderId;
    for (const p of parts) id = await folder(id, p);
    return id;
  } catch (e) {
    throw galatDrive(e);
  }
}

export async function uploadFile(
  parentId: string,
  name: string,
  mimeType: string,
  data: Buffer,
): Promise<string> {
  if (DEMO) return "demo";
  try {
    const api = await driveApi();
    // A fresh stream per attempt: a stream that was half sent can't be resent.
    const res = await cobaDrive("unggah", () =>
      api.files.create({
        requestBody: { name, parents: [parentId] },
        media: { mimeType, body: Readable.from(data) },
        fields: "id",
      }),
    );
    return res.data.id!;
  } catch (e) {
    // The folder was deleted or moved in Drive: forget the remembered ids so
    // the next try (the queue retries by itself) finds or recreates it.
    if (infoGalat(e).status === 404) {
      folderCache.clear();
      throw new HttpError(503, "Folder foto di Google Drive tidak ditemukan. Dibuat ulang dan dicoba lagi otomatis.");
    }
    throw galatDrive(e);
  }
}

export async function downloadFile(fileId: string): Promise<{ data: Buffer; mimeType: string }> {
  if (DEMO) return demoImage(fileId);
  const api = await driveApi();
  // Both requests at once instead of one after the other.
  const [meta, res] = await Promise.all([
    cobaDrive("baca info", () => api.files.get({ fileId, fields: "mimeType" })),
    cobaDrive("unduh", () => api.files.get({ fileId, alt: "media" }, { responseType: "arraybuffer" })),
  ]);
  return {
    data: Buffer.from(res.data as ArrayBuffer),
    mimeType: meta.data.mimeType ?? "application/octet-stream",
  };
}

export async function trashFile(fileId: string) {
  if (DEMO) return;
  try {
    await (await driveApi()).files.update({ fileId, requestBody: { trashed: true } });
  } catch {
    // File may already be gone; the database row is what matters.
  }
}
