import 'dotenv/config';
import {readFile} from 'node:fs/promises';
import {db} from '../src/lib/db';
import {importPublicSnapshot} from '../src/lib/public-import';
import {canonicalCourses} from '../src/lib/canonical-courses';
import {seedServices} from '../prisma/seed-services';
async function main(){if(process.env.APP_ENV!=='private'||process.env.DEMO_AUTH!=='false')throw new Error('私人初始化需 APP_ENV=private、DEMO_AUTH=false');await importPublicSnapshot(db,JSON.parse(await readFile('data/public-courses/1151.json','utf8')));const result=await canonicalCourses(db);await db.demoSetting.upsert({where:{id:'planner'},update:{},create:{id:'planner'}});await seedServices(db,{demo:false});console.log(`私人資料初始化完成：${result.total}門公開課程；沒有建立示範使用者、作業、歷程或預約場地。`);}
main().catch(()=>{console.error('私人資料初始化未完成，既有使用資料保留；請檢查部署設定及migration。');process.exitCode=1;}).finally(()=>db.$disconnect());
