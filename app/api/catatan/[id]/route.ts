import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { find, remove } from "@/lib/db";

/** Delete a note: its author, or any admin. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await apiUser(["pembimbing", "admin"]);
    const { id } = await params;
    const c = await find("catatan", (x) => x.id === id);
    if (!c) throw new HttpError(404, "Catatan tidak ditemukan");
    if (c.penulis_id !== me.id && me.peran !== "admin") throw new HttpError(403, "Hanya penulisnya yang bisa menghapus");
    await remove("catatan", id);
    return NextResponse.json({ ok: true });
  });
}
