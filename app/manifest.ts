import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JAM · Jejak Anak Magang",
    short_name: "JAM",
    description: "Catat jejakmu tiap hari, cetak tiap minggu.",
    start_url: "/beranda",
    scope: "/",
    display: "standalone",
    background_color: "#164c58",
    theme_color: "#0f4953",
    lang: "id",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
