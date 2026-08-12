import { SignJWT, jwtVerify } from "jose";

const COOKIE = "bank_session";

function getSecret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error("AUTH_SECRET must be set to a string of at least 32 characters");
  }
  return new TextEncoder().encode(s);
}

export async function signSessionToken(payload: { sub: number; email: string; name: string }) {
  return new SignJWT({ email: payload.email, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.sub))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifySessionToken(token: string) {
  const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
  const sub = payload.sub;
  if (!sub) return null;
  const id = Number(sub);
  if (!Number.isFinite(id)) return null;
  const email = typeof payload.email === "string" ? payload.email : null;
  if (!email) return null;
  const name = typeof payload.name === "string" ? payload.name : email.split("@")[0];
  return { id, email, name };
}

export const sessionCookieName = COOKIE;

export function sessionCookieOptions() {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}
