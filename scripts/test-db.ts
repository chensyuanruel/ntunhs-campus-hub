import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
if(!process.env.DATABASE_URL?.includes("p1-test.db"))throw new Error("只允許操作 p1-test.db 測試資料庫");
mkdirSync("prisma",{recursive:true});
const commands=[["tsx","scripts/migrate.ts"],["prisma","db","seed"]];
for(const command of commands){const result=spawnSync(resolve("node_modules/.bin",command[0]),command.slice(1),{stdio:"inherit",env:{...process.env,NODE_ENV:"development",APP_ENV:"test"}});if(result.status!==0)process.exit(result.status??1);}
