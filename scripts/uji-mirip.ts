// Uji pemeriksa kemiripan uraian (npm run test:mirip).
import { AMBANG_MIRIP, cariMirip, skorMirip } from "../lib/mirip";

let gagal = 0;
function cek(nama: string, ok: boolean, info = "") {
  console.log(`${ok ? "OK  " : "GAGAL"} ${nama} ${info}`);
  if (!ok) gagal++;
}

const asli =
  "Mengatasi Printer Epson L1210 yang Tidak Dapat Menyala. Melakukan pengecekan pada printer yang tidak dapat menyala. Penanganan dilakukan dengan mencabut dan memasang kembali kabel power, lalu mengecek adaptor.";
const persis = asli;
const sedikitDiubah =
  "Mengatasi printer Epson L1210 yg tidak dapat menyala. Melakukan pengecekan pada printer yang tidak dapat menyala, penanganan dilakukan dengan mencabut dan memasang kembali kabel power lalu mengecek adaptornya.";
const sebagian = "Hari ini " + asli + " Setelah itu saya membantu merapikan kabel jaringan di ruang server bersama teknisi.";
const berbeda =
  "Membantu teknisi memasang access point baru di lorong IGD, lalu menguji kecepatan WiFi di beberapa titik dan mencatat hasilnya.";
const temaSama =
  "Memperbaiki printer di poli anak yang kertasnya sering macet. Saya membersihkan roller penarik kertas dan mencoba mencetak halaman uji.";

const s = (a: string, b: string) => skorMirip(a, b).toFixed(2);
cek("salinan persis", skorMirip(persis, asli) === 1, s(persis, asli));
cek("salinan diubah sedikit tetap terdeteksi", skorMirip(sedikitDiubah, asli) >= AMBANG_MIRIP, s(sedikitDiubah, asli));
cek("asli disalin lalu ditambah kalimat", cariMirip(sebagian, [{ uraian: asli }])?.skor === 1, `${s(sebagian, asli)} / ${s(asli, sebagian)}`);
cek("uraian berbeda tidak ditandai", skorMirip(berbeda, asli) < AMBANG_MIRIP, s(berbeda, asli));
cek("tema sama (printer) tapi ditulis sendiri tidak ditandai", skorMirip(temaSama, asli) < AMBANG_MIRIP, s(temaSama, asli));
cek("kalimat pendek tidak dicek", skorMirip("Rapat pagi bersama tim IT", "Rapat pagi bersama tim IT") === 0);
cek("huruf besar dan tanda baca diabaikan", skorMirip(asli.toUpperCase().replace(/\./g, "!"), asli) === 1);
const hit = cariMirip(sedikitDiubah, [{ uraian: berbeda, id: 1 }, { uraian: asli, id: 2 }]);
cek("cariMirip memilih yang paling mirip", hit?.item.id === 2);
cek("cariMirip null jika tidak ada", cariMirip(berbeda, [{ uraian: asli }]) === null);

if (gagal) {
  console.log(`\n${gagal} uji gagal`);
  process.exit(1);
}
console.log("\nSemua uji lolos");
