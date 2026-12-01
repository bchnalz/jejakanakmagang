import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { readSession, type Session } from "./session";
import { find, type User } from "./db";

export type Me = { session: Session; user: User | undefined };

/** Deduplicated per request, so the layout and the page share one lookup. */
export const getMe = cache(async (): Promise<Me | null> => {
  const session = await readSession();
  if (!session) return null;
  const user = await find("users", (u) => u.email.toLowerCase() === session.email.toLowerCase());
  return { session, user };
});

export const isStaff = (u: User) => u.peran === "pembimbing" || u.peran === "admin";

/** For pages: redirect to the landing page unless the user is an active member. */
export async function requireActive(roles?: User["peran"][]): Promise<User> {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  if (roles && !roles.includes(me.user.peran)) redirect("/beranda");
  return me.user;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** For API routes. */
export async function apiUser(roles?: User["peran"][]): Promise<User> {
  const me = await getMe();
  if (!me) throw new HttpError(401, "Belum login");
  if (!me.user || me.user.status !== "aktif") throw new HttpError(403, "Akun belum aktif");
  if (roles && !roles.includes(me.user.peran)) throw new HttpError(403, "Tidak punya akses");
  return me.user;
}

export function canView(viewer: User, ownerId: string) {
  return viewer.id === ownerId || isStaff(viewer);
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Terjadi kesalahan di server" }, { status: 500 });
  }
}
