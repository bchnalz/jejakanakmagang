import "server-only";
import { HttpError } from "./auth";
import { DEMO } from "./demo";

/** Image types JAM accepts and serves. SVG is deliberately excluded (it can carry scripts). */
export const SAFE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type SafeImageType = (typeof SAFE_IMAGE_TYPES)[number];

/** Detects the real image type from the file's first bytes. The browser-sent type is not trusted. */
export function sniffImage(buf: Buffer): SafeImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString("ascii", 0, 6))) return "image/gif";
  return null;
}

/** Reads an uploaded file, enforces a size limit and returns its bytes and verified type. */
export async function readImage(file: File, maxBytes: number, label = "Foto") {
  if (file.size > maxBytes) throw new HttpError(400, `${label} terlalu besar (maks. ${Math.round(maxBytes / 1024 / 1024)} MB)`);
  const data = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(data);
  if (!type) throw new HttpError(400, `${label} harus berupa gambar JPG, PNG, WebP, atau GIF`);
  return { data, type, ext: type.split("/")[1].replace("jpeg", "jpg") };
}

/** Response for an image stored in Drive, served so the browser can never run it as a page. */
export function imageResponse(data: Buffer, storedType: string, cache: string) {
  const type = DEMO ? storedType : (SAFE_IMAGE_TYPES as readonly string[]).includes(storedType) ? storedType : sniffImage(data) ?? "application/octet-stream";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
