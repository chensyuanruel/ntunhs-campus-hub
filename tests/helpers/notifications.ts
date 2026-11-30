import {db} from '../../src/lib/db';
async function main(){if(process.env.DATABASE_URL!=='file:./prisma/p1-test.db')throw new Error('僅隔離測試資料庫可建立測試通知');const prefix=process.argv[2];if(!/^browser-notices-[a-f0-9-]{36}$/.test(prefix??''))throw new Error('測試識別碼不正確');await db.notification.createMany({data:Array.from({length:55},(_,i)=>({userId:'student-a',eventKey:`${prefix}-${i}`,title:`${prefix}測試通知`,message:'本站瀏覽器分頁測試',type:'REVIEW',href:'/leave'}))});}
main().catch(()=>{process.exitCode=1;}).finally(()=>db.$disconnect());
