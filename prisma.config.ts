import "dotenv/config";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";
const rawUrl = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const databaseUrl = rawUrl.startsWith("file:") ? `file:${resolve(process.cwd(), rawUrl.slice(5))}` : rawUrl;
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: databaseUrl },
});
