import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { configStatus, originOf } from "@/lib/config";
import { getMe } from "@/lib/auth";

export const dynamic = "force-dynamic";

const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/drive.file"];

export async function GET(req: Request) {
  const s = configStatus();
  if (!s.clientId || !s.clientSecret || !s.adminEmails) {
    return NextResponse.redirect(new URL("/setup", req.url));
  }
  // Once the app is connected, only a signed-in admin may connect it again.
  if (s.refreshToken && s.sessionSecret) {
    const me = await getMe().catch(() => null);
    if (me?.user?.peran !== "admin" || me.user.status !== "aktif") {
      return NextResponse.redirect(new URL("/setup", req.url));
    }
  }
  const origin = originOf(req);
  const state = randomBytes(16).toString("hex");
  const client = new OAuth2Client(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, `${origin}/api/setup/callback`);
  const url = client.generateAuthUrl({ access_type: "offline", prompt: "consent", scope: SCOPES, state });
  const res = NextResponse.redirect(url);
  res.cookies.set("jam_setup_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/setup", maxAge: 600 });
  return res;
}
