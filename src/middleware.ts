import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

async function verify(token: string | undefined, secret: string | undefined) {
  if (!token || !secret || secret.length < 32) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
    });
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("bank_session")?.value;
  const secret = process.env.AUTH_SECRET;

  const authPaths = pathname === "/login" || pathname === "/signup";
  const ok = await verify(token, secret);

  if (authPaths && ok) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const protectedPath =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/accounts") ||
    pathname.startsWith("/transactions") ||
    pathname.startsWith("/profile");

  if (!protectedPath) {
    return NextResponse.next();
  }

  if (!ok) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/accounts/:path*",
    "/transactions/:path*",
    "/profile/:path*",
    "/login",
    "/signup",
  ],
};
