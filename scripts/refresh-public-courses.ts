import "dotenv/config";
import {canonicalCourses} from "../src/lib/canonical-courses";
import {spawnSync} from "node:child_process";
import {readFile} from "node:fs/promises";
import {db} from "../src/lib/db";
import {importPublicSnapshot} from "../src/lib/public-import";
async function main(){const argument=process.argv[2]??"--term=1151";if(!/^--term=\d{3}[12]$/.test(argument)||process.argv.length>3)throw new Error("請使用 --term=1151 格式。");const term=argument.slice(7),output=`.cache/public-courses/${term}.json`;const result=spawnSync("python3",["scripts/fetch-public-courses.py","--term",term,"--output",output],{stdio:"inherit",timeout:120000});if(result.status!==0)throw new Error("公開查詢未成功，保留舊快照。");const run=await importPublicSnapshot(db,JSON.parse(await readFile(output,"utf8")));await canonicalCourses(db);console.log(`公開課程快照已儲存：${run.term}／${run.courseCount} 門。`);}
main().catch(()=>{console.error("公開課表更新失敗，原有快照與私人資料保留；沒有跟隨登入或私人系統。");process.exitCode=1;}).finally(()=>db.$disconnect());
