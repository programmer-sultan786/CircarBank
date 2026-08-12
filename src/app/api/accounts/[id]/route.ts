import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getSession } from "@/lib/session";
import { jsonError } from "@/lib/api-errors";
import type { RowDataPacket } from "mysql2";

type AccountRow = RowDataPacket & { id: number; user_id: number; account_name: string; account_type: string; balance: string };

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isFinite(id)) return jsonError("Invalid account id", 400);

  try {
    const [rows] = await pool.execute<AccountRow[]>(
      `SELECT id, user_id, account_name, account_type, balance FROM accounts WHERE id = :id AND user_id = :userId LIMIT 1`,
      { id, userId: session.id }
    );
    const acc = rows[0];
    if (!acc) return jsonError("Account not found", 404);
    return NextResponse.json({
      account: {
        id: acc.id,
        userId: acc.user_id,
        accountName: acc.account_name,
        accountType: acc.account_type,
        balance: Number(acc.balance),
      },
    });
  } catch (e) {
    console.error(e);
    return jsonError("Failed to load account", 500);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isFinite(id)) return jsonError("Invalid account id", 400);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [mine] = await conn.execute<AccountRow[]>(
      `SELECT id FROM accounts WHERE id = :id AND user_id = :userId FOR UPDATE`,
      { id, userId: session.id }
    );
    if (!mine.length) {
      await conn.rollback();
      return jsonError("Account not found", 404);
    }

    const [countRows] = await conn.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS c FROM accounts WHERE user_id = :userId`,
      { userId: session.id }
    );
    const count = Number(countRows[0]?.c ?? 0);
    if (count <= 1) {
      await conn.rollback();
      return jsonError("You must keep at least one account", 400);
    }

    const [txRows] = await conn.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS c FROM transactions WHERE from_account = :id OR to_account = :id`,
      { id }
    );
    if (Number(txRows[0]?.c ?? 0) > 0) {
      await conn.rollback();
      return jsonError(
        "Cannot delete an account that has transaction history. Use another account or contact support.",
        400
      );
    }

    await conn.execute(`DELETE FROM accounts WHERE id = :id`, { id });
    await conn.commit();
    return NextResponse.json({ ok: true });
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return jsonError("Could not delete account", 500);
  } finally {
    conn.release();
  }
}
