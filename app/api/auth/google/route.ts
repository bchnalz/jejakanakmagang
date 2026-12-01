import { NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { createSession } from "@/lib/session";
import { env } from "@/lib/env";
import { handle } from "@/lib/auth";

export async function POST(req: Request) {
  return handle(async () => {
    const { credential } = await req.json();
    if (!credential) return NextResponse.json({ error: "Token kosong" }, { status: 400 });
    const ticket = await new OAuth2Client(env.clientId).verifyIdToken({
      idToken: credential,
      audience: env.clientId,
    });
    const p = ticket.getPayload();
    if (!p?.email || !p.email_verified) {
      return NextResponse.json({ error: "Email Google belum terverifikasi" }, { status: 400 });
    }
    await createSession({ email: p.email.toLowerCase(), name: p.name ?? p.email, picture: p.picture });
    return NextResponse.json({ ok: true });
  });
}
