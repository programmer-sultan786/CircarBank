import mysql from "mysql2/promise";

function getPool() {
  const host = process.env.MYSQL_HOST ?? "127.0.0.1";
  const port = Number(process.env.MYSQL_PORT ?? 3306);
  const user = process.env.MYSQL_USER ?? "root";
  const password = process.env.MYSQL_PASSWORD ?? "";
  const database = process.env.MYSQL_DATABASE ?? "bank_app";

  return mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    namedPlaceholders: true,
  });
}

const globalForDb = globalThis as unknown as { dbPool: ReturnType<typeof getPool> | undefined };

export const pool = globalForDb.dbPool ?? getPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.dbPool = pool;
}
