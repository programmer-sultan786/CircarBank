import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getSession } from "@/lib/session";
import { jsonError } from "@/lib/api-errors";
import { signSessionToken, sessionCookieName, sessionCookieOptions } from "@/lib/jwt";
import type { RowDataPacket } from "mysql2";

type UserRow = RowDataPacket & { id: number; email: string; name: string; phone: string | null };

export async function GET() {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, email, name, phone FROM users WHERE id = :id LIMIT 1`,
      { id: session.id }
    );
    const u = rows[0];
    if (!u) return jsonError("User not found", 404);
    return NextResponse.json({
      user: { id: u.id, email: u.email, name: u.name, phone: u.phone ?? "" },
    });
  } catch (e) {
    console.error(e);
    return jsonError("Failed to load profile", 500);
  }
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  let body: { email?: unknown; name?: unknown; phone?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : undefined;
  const name =
    typeof body.name === "string" ? body.name.trim() : undefined;
  const phone =
    body.phone === null || body.phone === undefined
      ? undefined
      : typeof body.phone === "string"
        ? body.phone.trim()
        : undefined;

  if (email !== undefined && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return jsonError("Valid email is required", 400);
  }
  if (name !== undefined && (!name || name.length < 2)) {
    return jsonError("Name must be at least 2 characters", 400);
  }

  try {
    let nextEmail = session.email;
    let nextName = session.name;
    if (email !== undefined && email !== session.email) {
      await pool.execute(`UPDATE users SET email = :email WHERE id = :id`, {
        email,
        id: session.id,
      });
      nextEmail = email;
    }
    if (name !== undefined && name !== session.name) {
      await pool.execute(`UPDATE users SET name = :name WHERE id = :id`, {
        name,
        id: session.id,
      });
      nextName = name;
    }
    if (phone !== undefined) {
      const p = phone === "" ? null : phone.slice(0, 32);
      await pool.execute(`UPDATE users SET phone = :phone WHERE id = :id`, {
        phone: p,
        id: session.id,
      });
    }

    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, email, name, phone FROM users WHERE id = :id LIMIT 1`,
      { id: session.id }
    );
    const u = rows[0]!;
    const res = NextResponse.json({
      user: { id: u.id, email: u.email, name: u.name, phone: u.phone ?? "" },
    });
    if (nextEmail !== session.email || nextName !== session.name) {
      const token = await signSessionToken({ sub: session.id, email: nextEmail, name: nextName });
      res.cookies.set(sessionCookieName, token, sessionCookieOptions());
    }
    return res;
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === "ER_DUP_ENTRY") {
      return jsonError("That email is already in use", 409);
    }
    console.error(e);
    return jsonError("Could not update profile", 500);
  }
}
