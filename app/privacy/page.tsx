import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Kebijakan Privasi" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <Link href="/"><Logo /></Link>
      <article className="card mt-6 space-y-4 p-6 text-[15px] leading-relaxed">
        <h1 className="text-2xl font-extrabold text-teal">Kebijakan Privasi JAM</h1>
        <p className="text-sm text-muted">Berlaku sejak 1 Desember 2026</p>

        <p>
          JAM (Jejak Anak Magang) adalah aplikasi internal untuk mencatat kegiatan magang, memantau laporan,
          dan mencetak laporan mingguan. Halaman ini menjelaskan data apa yang kami simpan dan bagaimana
          data itu dipakai.
        </p>

        <h2 className="text-lg font-bold text-teal">Data yang kami kumpulkan</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Dari akun Google saat kamu masuk: nama, alamat email, dan foto profil.</li>
          <li>Dari formulir pendaftaran dan halaman Profil: sekolah, jurusan, periode magang, dan pembimbing.</li>
          <li>Isi yang kamu tulis atau unggah: catatan kegiatan, foto kegiatan, foto profil (jika kamu menggantinya), dan pesan chat.</li>
          <li>Jika kamu menyalakan notifikasi: alamat langganan notifikasi dari browser.</li>
        </ul>

        <h2 className="text-lg font-bold text-teal">Untuk apa data dipakai</h2>
        <p>
          Data hanya dipakai untuk menjalankan JAM: menampilkan dan mencetak laporan magang, memungkinkan
          pembimbing memantau kegiatan, chat bersama, dan mengirim notifikasi pesan baru. Data tidak dijual,
          tidak dipakai untuk iklan, dan tidak dibagikan ke pihak lain.
        </p>

        <h2 className="text-lg font-bold text-teal">Di mana data disimpan</h2>
        <p>
          Data disimpan di Google Sheets dan Google Drive milik pengelola JAM, dan aplikasinya berjalan di
          Vercel. Foto dan data hanya bisa dilihat oleh pengguna yang sudah login dan disetujui admin:
          anak magang melihat datanya sendiri, sedangkan pembimbing dan admin bisa melihat laporan anak magang.
        </p>

        <h2 className="text-lg font-bold text-teal">Akses ke akun Google</h2>
        <p>
          Saat masuk dengan Google, JAM hanya meminta nama, email, dan foto profil untuk mengenali akunmu.
          JAM tidak membaca email, kontak, atau file di Google Drive-mu.
        </p>

        <h2 className="text-lg font-bold text-teal">Menghapus data</h2>
        <p>
          Kamu bisa menghapus kegiatan dan foto sendiri kapan saja di aplikasi. Untuk menghapus akun dan
          seluruh datamu, hubungi admin JAM.
        </p>

        <h2 className="text-lg font-bold text-teal">Kontak</h2>
        <p>Pertanyaan tentang privasi bisa disampaikan ke admin atau pembimbing magangmu.</p>
      </article>
    </main>
  );
}
