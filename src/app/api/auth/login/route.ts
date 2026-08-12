import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { pool } from "@/lib/db";
import { jsonError } from "@/lib/api-errors";
import { signSessionToken, sessionCookieName, sessionCookieOptions } from "@/lib/jwt";
import type { RowDataPacket } from "mysql2";

type UserRow = RowDataPacket & { id: number; email: string; name: string; password: string };

export async function POST(req: Request) {
  let body: { userId?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const userId = Number(body.userId);
  const password = typeof body.password === "string" ? body.password : "";

  if (!Number.isFinite(userId) || !password) {
    return jsonError("User ID and password are required", 400);
  }

  try {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, email, name, password FROM users WHERE id = :userId LIMIT 1`,
      { userId }
    );
    const user = rows[0];
    if (!user) {
      return jsonError("Invalid user ID or password", 401);
    }
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return jsonError("Invalid user ID or password", 401);
    }

    const token = await signSessionToken({ sub: user.id, email: user.email, name: user.name });
    const res = NextResponse.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
    res.cookies.set(sessionCookieName, token, sessionCookieOptions());
    return res;
  } catch (e) {
    console.error(e);
    return jsonError("Login failed", 500);
  }
}
