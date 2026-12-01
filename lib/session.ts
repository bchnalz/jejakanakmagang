import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";
import { DEMO } from "./demo";

const COOKIE = "jam_session";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 hari

export type Session = { email: string; name: string; picture?: string };

function key() {
  return new TextEncoder().encode(DEMO ? "demo-secret-demo-secret-demo-secret" : env.sessionSecret);
}

export async function createSession(s: Session) {
  const token = await new SignJWT(s)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function readSession(): Promise<Session | null> {
  if (DEMO) {
    // Demo: pick a user with ?as cookie (jam_demo_as=budi@demo.id); default = intern.
    const as = (await cookies()).get("jam_demo_as")?.value;
    if (as === "none") return null;
    const email = as ?? "budi@demo.id";
    return { email, name: email.split("@")[0] };
  }
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return { email: String(payload.email), name: String(payload.name), picture: payload.picture as string | undefined };
  } catch {
    return null;
  }
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}
