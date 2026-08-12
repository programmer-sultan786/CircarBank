import { cookies } from "next/headers";
import { sessionCookieName, verifySessionToken } from "./jwt";

export type SessionUser = { id: number; email: string; name: string };

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(sessionCookieName)?.value;
  if (!raw) return null;
  try {
    return await verifySessionToken(raw);
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionUser> {
  const s = await getSession();
  if (!s) {
    throw new Error("Unauthorized");
  }
  return s;
}
