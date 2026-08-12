import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { pool } from "@/lib/db";
import { jsonError } from "@/lib/api-errors";
import { signSessionToken, sessionCookieName, sessionCookieOptions } from "@/lib/jwt";
import type { ResultSetHeader } from "mysql2";

export async function POST(req: Request) {
  let body: { email?: string; name?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("Valid email is required", 400);
  }
  if (!name || name.length < 2) {
    return jsonError("Name must be at least 2 characters", 400);
  }
  if (password.length < 8) {
    return jsonError("Password must be at least 8 characters", 400);
  }

  const hash = await bcrypt.hash(password, 12);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ins] = await conn.execute<ResultSetHeader>(
      `INSERT INTO users (email, name, password) VALUES (:email, :name, :password)`,
      { email, name, password: hash }
    );
    const userId = ins.insertId;
    await conn.execute(
      `INSERT INTO accounts (user_id, account_name, account_type, balance) VALUES (:userId, :accountName, 'checking', 0.00)`,
      { userId, accountName: `Checking Account - ${name}` }
    );
    await conn.commit();

    const token = await signSessionToken({ sub: userId, email, name });
    const res = NextResponse.json({ ok: true, user: { id: userId, email, name } });
    res.cookies.set(sessionCookieName, token, sessionCookieOptions());
    return res;
  } catch (e: unknown) {
    await conn.rollback();
    const err = e as { code?: string };
    if (err.code === "ER_DUP_ENTRY") {
      return jsonError("An account with this email already exists", 409);
    }
    console.error(e);
    return jsonError("Could not create account", 500);
  } finally {
    conn.release();
  }
}
