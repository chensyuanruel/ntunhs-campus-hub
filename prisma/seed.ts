import "dotenv/config";
import {readFile} from "node:fs/promises";
import {PrismaBetterSqlite3} from "@prisma/adapter-better-sqlite3";
import {PrismaClient} from "../src/generated/prisma/client";
import {importPublicSnapshot} from "../src/lib/public-import";
import {canonicalCourses} from "../src/lib/canonical-courses";
import {seedServices} from "./seed-services";
const db=new PrismaClient({adapter:new PrismaBetterSqlite3({url:process.env.DATABASE_URL??"file:./prisma/dev.db"})});
async function main(){if(process.env.NODE_ENV==="production")throw new Error("正式環境不建立示範帳號");
 for(const [id,displayName,role]of [["student-a","學生 A","STUDENT"],["student-b","學生 B","STUDENT"],["teacher-a","測試教師 A","TEACHER"],["teacher-b","測試教師 B","TEACHER"],["admin","管理員","ADMIN"]]as const){await db.user.upsert({where:{id},update:{},create:{id,username:id,displayName,role,isDemo:true,privateNote:"僅供本站測試，請勿填寫學籍或醫療資料。"}});await db.userPreference.upsert({where:{userId:id},update:{},create:{userId:id}});}
 await importPublicSnapshot(db,JSON.parse(await readFile("data/public-courses/1151.json","utf8")));const result=await canonicalCourses(db);console.log(`公開課程已接入排課：${result.total} 門；移除虛構課程 ${result.removed} 門。`);
 await db.demoSetting.upsert({where:{id:"planner"},update:{},create:{id:"planner"}});
 await seedServices(db);
}
main().catch(()=>{console.error("資料初始化未完成，請檢查 migration 與資料來源；未輸出私人內容。");process.exitCode=1;}).finally(()=>db.$disconnect());
