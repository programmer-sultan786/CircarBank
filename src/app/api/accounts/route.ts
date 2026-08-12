import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getSession } from "@/lib/session";
import { jsonError } from "@/lib/api-errors";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

type AccountRow = RowDataPacket & { id: number; user_id: number; account_name: string; account_type: string; balance: string };

export async function GET() {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const [rows] = await pool.execute<AccountRow[]>(
      `SELECT id, user_id, account_name, account_type, balance FROM accounts WHERE user_id = :userId ORDER BY id ASC`,
      { userId: session.id }
    );
    return NextResponse.json({
      accounts: rows.map((a) => ({
        id: a.id,
        userId: a.user_id,
        accountName: a.account_name,
        accountType: a.account_type,
        balance: Number(a.balance),
      })),
    });
  } catch (e) {
    console.error(e);
    return jsonError("Failed to load accounts", 500);
  }
}

export async function POST() {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const accountName = `Checking Account - ${session.name}`;
    const [r] = await pool.execute<ResultSetHeader>(
      `INSERT INTO accounts (user_id, account_name, account_type, balance) VALUES (:userId, :accountName, 'checking', 0.00)`,
      { userId: session.id, accountName }
    );
    return NextResponse.json({
      account: { id: r.insertId, userId: session.id, accountName, accountType: 'checking', balance: 0 },
    });
  } catch (e) {
    console.error(e);
    return jsonError("Failed to create account", 500);
  }
}
