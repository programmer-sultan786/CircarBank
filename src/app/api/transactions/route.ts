import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getSession } from "@/lib/session";
import { jsonError } from "@/lib/api-errors";
import type { RowDataPacket } from "mysql2";

type TxRow = RowDataPacket & {
  id: number;
  from_account: number;
  to_account: number;
  amount: string;
  created_at: Date;
  from_email: string;
  to_email: string;
};

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  const url = new URL(req.url);
  const accountId = url.searchParams.get("accountId");
  const filterAccount = accountId ? Number(accountId) : null;
  if (accountId !== null && accountId !== "" && !Number.isFinite(filterAccount)) {
    return jsonError("Invalid accountId", 400);
  }

  try {
    const [rows] = await pool.execute<TxRow[]>(
      `
      SELECT
        t.id,
        t.from_account,
        t.to_account,
        t.amount,
        t.created_at,
        ue.email AS from_email,
        ur.email AS to_email
      FROM transactions t
      INNER JOIN accounts af ON af.id = t.from_account
      INNER JOIN accounts at ON at.id = t.to_account
      INNER JOIN users ue ON ue.id = af.user_id
      INNER JOIN users ur ON ur.id = at.user_id
      WHERE (af.user_id = :userId OR at.user_id = :userId)
        ${filterAccount !== null && Number.isFinite(filterAccount) ? "AND (t.from_account = :aid OR t.to_account = :aid)" : ""}
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT 200
      `,
      filterAccount !== null && Number.isFinite(filterAccount)
        ? { userId: session.id, aid: filterAccount }
        : { userId: session.id }
    );

    return NextResponse.json({
      transactions: rows.map((t) => ({
        id: t.id,
        fromAccount: t.from_account,
        toAccount: t.to_account,
        amount: Number(t.amount),
        createdAt: t.created_at instanceof Date ? t.created_at.toISOString() : String(t.created_at),
        fromEmail: t.from_email,
        toEmail: t.to_email,
      })),
    });
  } catch (e) {
    console.error(e);
    return jsonError("Failed to load transactions", 500);
  }
}

type AccRow = RowDataPacket & { id: number; balance: string };

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  let body: { fromAccount?: unknown; toAccount?: unknown; amount?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const fromAccount = Number(body.fromAccount);
  const toAccount = Number(body.toAccount);
  const amount = Number(body.amount);

  if (!Number.isFinite(fromAccount) || !Number.isFinite(toAccount)) {
    return jsonError("Valid from and to accounts are required", 400);
  }
  if (fromAccount === toAccount) {
    return jsonError("Cannot transfer to the same account", 400);
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return jsonError("Amount must be a positive number", 400);
  }

  const amountStr = amount.toFixed(2);
  const amt = Number(amountStr);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [fromRows] = await conn.execute<AccRow[]>(
      `SELECT id, balance FROM accounts WHERE id = :id AND user_id = :userId FOR UPDATE`,
      { id: fromAccount, userId: session.id }
    );
    const from = fromRows[0];
    if (!from) {
      await conn.rollback();
      return jsonError("Sender account not found or not yours", 404);
    }

    const [toRows] = await conn.execute<AccRow[]>(
      `SELECT id, balance FROM accounts WHERE id = :id FOR UPDATE`,
      { id: toAccount }
    );
    const to = toRows[0];
    if (!to) {
      await conn.rollback();
      return jsonError("Recipient account not found", 404);
    }

    const fromBal = Number(from.balance);
    if (fromBal < amt) {
      await conn.rollback();
      return jsonError("Insufficient balance", 400);
    }

    await conn.execute(
      `UPDATE accounts SET balance = balance - :amt WHERE id = :id`,
      { amt, id: fromAccount }
    );
    await conn.execute(
      `UPDATE accounts SET balance = balance + :amt WHERE id = :id`,
      { amt, id: toAccount }
    );
    await conn.execute(
      `INSERT INTO transactions (from_account, to_account, amount) VALUES (:fromAccount, :toAccount, :amt)`,
      { fromAccount, toAccount, amt }
    );

    await conn.commit();
    return NextResponse.json({ ok: true });
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return jsonError("Transfer failed", 500);
  } finally {
    conn.release();
  }
}
