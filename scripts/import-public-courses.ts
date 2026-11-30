import "dotenv/config";
import {readFile} from "node:fs/promises";
import {db} from "../src/lib/db";
import {importPublicSnapshot} from "../src/lib/public-import";
async function main(){const path=process.argv[2];if(!path)throw new Error("請提供已解析的公開課程 JSON 檔案。");const run=await importPublicSnapshot(db,JSON.parse(await readFile(path,"utf8")));console.log(`公開課程匯入完成：${run.term}，${run.courseCount} 門課程，${run.meetingCount} 筆時段；來源與查核日期已儲存。`);}
main().catch(()=>{console.error("公開資料匯入失敗；原有快照、個人資料與方案均保留，請檢查格式或來源。");process.exitCode=1;}).finally(()=>db.$disconnect());
