import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/auth";
import { update } from "@/lib/db";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await apiUser(["admin"]);
    const { id } = await params;
    // Soft delete so old chat messages that used this sticker still render.
    await update("stiker", id, { aktif: "tidak" });
    return NextResponse.json({ ok: true });
  });
}
