import "dotenv/config";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
// Ensure the local file exists before Prisma's schema engine inspects it.
// Opening with append never truncates an existing database.
const url=process.env.DATABASE_URL??"file:./prisma/dev.db";
if(!url.startsWith("file:"))throw new Error("P1 目前僅支援本機 SQLite，正式資料庫另於 P6 設定。");
const file=resolve(url.slice(5));mkdirSync(dirname(file),{recursive:true});closeSync(openSync(file,"a"));
const result=spawnSync(resolve("node_modules/.bin/prisma"),["migrate","deploy"],{stdio:"inherit",env:process.env});
process.exit(result.status??1);
