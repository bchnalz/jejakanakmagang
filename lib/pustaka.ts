// Perpustakaan: shared by server and browser (no server-only imports here).

export const JENIS = [
  { id: "tulisan", label: "Tulisan" },
  { id: "gambar", label: "Gambar" },
  { id: "video", label: "Video" },
] as const;
export type Jenis = (typeof JENIS)[number]["id"];

export const KATEGORI_KARYA = ["Desain", "Foto", "Video", "Tutorial", "Tulisan", "Proyek", "Lainnya"] as const;

export const STATUS_LABEL: Record<string, string> = {
  menunggu: "Menunggu tinjauan",
  terbit: "Terbit",
  ditolak: "Perlu diperbaiki",
};

export const MAX_GAMBAR = 6;
export const MAX_JUDUL = 120;
export const MAX_RINGKASAN = 300;
export const MAX_ISI = 20000;
export const MAX_ANGKATAN = 30;

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Returns the 11-character video id of a YouTube link, or null for anything else.
 * Accepts youtube.com/watch?v=, youtu.be/, /shorts/, /live/ and /embed/ links
 * (www., m. and music. hosts too). Only the id is ever stored; the app builds the
 * embed URL itself, so no user-written URL ends up in an iframe.
 */
export function youtubeId(input: string): string | null {
  const s = String(input ?? "").trim();
  if (!s || s.length > 300) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id = "";
  if (host === "youtu.be") {
    id = u.pathname.split("/")[1] ?? "";
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v") ?? "";
    else id = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1] ?? "";
  }
  return YT_ID.test(id) ? id : null;
}

export const isYoutubeId = (id: string) => YT_ID.test(id);
export const youtubeEmbed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const youtubeWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`;
