import "server-only";
import { Readable } from "node:stream";
import { authReady, getDrive } from "./google";
import { env } from "./env";
import { DEMO, demoImage } from "./demo";

const FOLDER = "application/vnd.google-apps.folder";
const folderCache = new Map<string, string>();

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
  const found = await api.files.list({
    q: `name='${esc(name)}' and '${parentId}' in parents and mimeType='${FOLDER}' and trashed=false`,
    fields: "files(id)",
    pageSize: 1,
  });
  let id = found.data.files?.[0]?.id;
  if (!id) {
    const created = await api.files.create({
      requestBody: { name, mimeType: FOLDER, parents: [parentId] },
      fields: "id",
    });
    id = created.data.id!;
  }
  folderCache.set(key, id);
  return id;
}

/** Folder path under the root JAM folder, e.g. ["Budi", "Minggu 2026-12-01"]. */
export async function folderPath(parts: string[]): Promise<string> {
  if (DEMO) return "demo";
  let id = env.driveFolderId;
  for (const p of parts) id = await folder(id, p);
  return id;
}

export async function uploadFile(
  parentId: string,
  name: string,
  mimeType: string,
  data: Buffer,
): Promise<string> {
  if (DEMO) return "demo";
  const res = await (await driveApi()).files.create({
    requestBody: { name, parents: [parentId] },
    media: { mimeType, body: Readable.from(data) },
    fields: "id",
  });
  return res.data.id!;
}

export async function downloadFile(fileId: string): Promise<{ data: Buffer; mimeType: string }> {
  if (DEMO) return demoImage(fileId);
  const api = await driveApi();
  // Both requests at once instead of one after the other.
  const [meta, res] = await Promise.all([
    api.files.get({ fileId, fields: "mimeType" }),
    api.files.get({ fileId, alt: "media" }, { responseType: "arraybuffer" }),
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
