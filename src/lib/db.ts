import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
const globalDb = globalThis as unknown as { campusDb?: PrismaClient };
export function createDb(url: string) {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}
export const db = globalDb.campusDb ?? createDb(process.env.DATABASE_URL ?? "file:./prisma/dev.db");
if (process.env.NODE_ENV !== "production") globalDb.campusDb = db;
