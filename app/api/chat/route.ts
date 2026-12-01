import { NextResponse } from "next/server";
import { after } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, insert, newId, nowIso } from "@/lib/db";
import { pushToAll } from "@/lib/push";

const PAGE = 100;

export async function GET(req: Request) {
  return handle(async () => {
    await apiUser();
    const after_ = new URL(req.url).searchParams.get("after");
    const [chat, users] = await Promise.all([all("chat"), all("users")]);
    const sorted = [...chat].sort((a, b) => a.dikirim_pada.localeCompare(b.dikirim_pada));
    const list = after_ ? sorted.filter((m) => m.dikirim_pada > after_) : sorted.slice(-PAGE);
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
