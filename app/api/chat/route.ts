import { NextResponse } from "next/server";
import { after } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, cari, insert, newId, nowIso } from "@/lib/db";
import { pushToAll } from "@/lib/push";

const PAGE = 100;

export async function GET(req: Request) {
  return handle(async () => {
    await apiUser();
    const q = new URL(req.url).searchParams.get("after");
    // Only an ISO time is a valid cursor; anything else means "latest page".
    const after_ = q && !Number.isNaN(Date.parse(q)) && /^\d{4}-\d{2}-\d{2}T/.test(q) ? new Date(q).toISOString() : null;
    // The latest page is cached and cleared by every new message, so the frequent
    // polls cost no database call. Only a client that fell far behind reads more.
    const [terbaru, users] = await Promise.all([
      cari("chat", {}, { urut: "dikirim_pada", turun: true, batas: PAGE }).then((r) => [...r].reverse()),
      all("users"),
    ]);
    let list = terbaru;
    if (after_) {
      list = terbaru.filter((m) => m.dikirim_pada > after_);
      if (list.length === terbaru.length && list.length === PAGE) {
        list = await cari("chat", { dikirim_pada: { setelah: after_ } }, { urut: "dikirim_pada" });
      }
    }
    const people = Object.fromEntries(
      users.map((u) => [u.id, { nama: u.nama, peran: u.peran, foto_url: u.foto_url }]),
    );
    return NextResponse.json({ messages: list, people });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const b = await req.json();
    const tipe = b.tipe === "stiker" ? "stiker" : "teks";
    const isi = String(b.isi ?? "").trim().slice(0, 2000);
    const stikerId = tipe === "stiker" ? String(b.stiker_id ?? "").slice(0, 40) : "";
    if (tipe === "teks" && !isi) throw new HttpError(400, "Pesan kosong");
    if (tipe === "stiker" && !stikerId) throw new HttpError(400, "Stiker tidak dipilih");
    const msg = await insert("chat", {
      id: newId(),
      user_id: user.id,
      tipe,
      isi,
      stiker_id: stikerId,
      dikirim_pada: nowIso(),
    });
    after(() =>
      pushToAll(
        { title: `${user.nama} di Chat JAM`, body: tipe === "stiker" ? "mengirim stiker" : isi.slice(0, 120), url: "/chat" },
        user.id,
      ),
    );
    return NextResponse.json({ ok: true, message: msg });
  });
}
