import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { pool } from "@/lib/db";
import { jsonError } from "@/lib/api-errors";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";

type UserRow = RowDataPacket & { password: string };

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Unauthorized", 401);

    const { currentPassword, newPassword, confirmPassword } = await request.json();

    // Validate inputs
    if (!currentPassword || !newPassword || !confirmPassword) {
      return jsonError("All fields are required", 400);
    }

    if (newPassword !== confirmPassword) {
      return jsonError("New passwords do not match", 400);
    }

    if (newPassword.length < 8) {
      return jsonError("New password must be at least 8 characters", 400);
    }

    // Get user from database
    const [rows] = await pool.execute<UserRow[]>(
      "SELECT password FROM users WHERE id = ?",
      [session.id]
    );

    if (rows.length === 0) {
      return jsonError("User not found", 404);
    }

    // Verify current password
    const passwordMatch = await bcrypt.compare(
      currentPassword,
      rows[0].password
    );

    if (!passwordMatch) {
      return jsonError("Current password is incorrect", 401);
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password in database
    await pool.execute(
      "UPDATE users SET password = ? WHERE id = ?",
      [hashedPassword, session.id]
    );

    return NextResponse.json({
      message: "Password changed successfully",
      success: true,
    });
  } catch (error) {
    console.error("Password change error:", error);
    return jsonError("Internal server error", 500);
  }
}
