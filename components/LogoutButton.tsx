"use client";
import { useRouter } from "next/navigation";
import { daftarAntrean, kosongkanAntrean } from "@/lib/antrean-core";

export function LogoutButton({ className = "btn-ghost" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      className={className}
      onClick={async () => {
        // Entries and saved pages on this phone belong to whoever is signed in;
        // the next person must not send or see them.
        const sisa = typeof indexedDB !== "undefined" ? await daftarAntrean().catch(() => []) : [];
        if (sisa.length && !confirm(`Ada ${sisa.length} kegiatan yang belum terkirim di HP ini. Kalau keluar sekarang, kegiatan itu dihapus. Tetap keluar?`)) return;
        await fetch("/api/auth/logout", { method: "POST" });
        await kosongkanAntrean().catch(() => {});
        navigator.serviceWorker?.controller?.postMessage({ type: "LUPAKAN" });
        router.replace("/");
        router.refresh();
      }}
    >
      Keluar
    </button>
  );
}
