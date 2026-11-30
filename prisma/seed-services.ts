import type {PrismaClient} from "../src/generated/prisma/client";
const source="https://www.ntunhs.edu.tw/p/412-1000-119.php?Lang=zh-tw";
const checked=new Date("2026-10-29T04:00:00Z");
export async function seedServices(db:PrismaClient,{demo=true}:{demo?:boolean}={}){
 if(demo){
 const courses=await db.course.findMany({where:{active:true,sourceKind:"PUBLIC"},orderBy:{code:"asc"},take:3});if(courses.length<3)throw new Error("需要公開課程資料");const a=courses[0],b=courses[2];
 for(const [teacherId,courseId]of [["teacher-a",a.id],["teacher-b",b.id]])await db.teachingAssignment.upsert({where:{teacherId_courseId:{teacherId,courseId}},update:{},create:{id:`local-reviewer-${teacherId}-${courseId}`,teacherId,courseId}});
 for(const [userId,courseId]of [["student-a",a.id],["student-a",b.id],["student-b",a.id]])await db.enrollment.upsert({where:{userId_courseId:{userId,courseId}},update:{},create:{id:`local-enroll-${userId}-${courseId}`,userId,courseId}});
 for(let i=1;i<=8;i++){const courseId=i%2?a.id:b.id;await db.assignment.upsert({where:{id:`local-assignment-${i}`},update:{},create:{id:`local-assignment-${i}`,courseId,title:`本站練習作業 ${i}（非校方作業）`,instructions:"只提交虛構練習文字或 HTTPS 作品連結，不上傳真實個人資料。這份作業不會送往 iClass。",dueAt:new Date(i===1?"2026-10-01T09:00:00Z":`2026-11-${String(1+i).padStart(2,"0")}T09:00:00Z`)}});}
 for(let i=1;i<=10;i++)await db.portfolioEntry.upsert({where:{id:`local-portfolio-${i}`},update:{},create:{id:`local-portfolio-${i}`,userId:i<=5?"student-a":"student-b",courseId:i%2?a.id:b.id,type:"反思",title:`私人測試歷程 ${i}`,content:"此為本站流程練習紀錄，不代表真實學校修課或學習成果。",date:new Date("2026-10-29T00:00:00+08:00"),tagsJson:'["私人測試"]'}});
 for(let i=1;i<=12;i++)await db.campusResource.upsert({where:{id:`local-announcement-${i}`},update:{},create:{id:`local-announcement-${i}`,kind:"ANNOUNCEMENT",title:`本站使用提醒 ${i}`,category:i%2?"平台使用":"私人測試",description:"這是私人測試平台的操作提醒，不是校方公告。請以公開課程來源及校方網站的最新資訊為準。",sourceStatus:"TEST",pinned:i===1}});
 }
 await db.portfolioEntry.updateMany({where:{id:{startsWith:"local-portfolio-"},type:"本站練習"},data:{type:"反思"}});
 const links=[
 ["official-students","PORTAL","在校學生服務總覽",source,"資訊入口"],
 ["official-course","PORTAL","校方課程查詢","https://system10.ntunhs.edu.tw/AcadInfoSystem/Modules/QueryCourse/QueryCourse.aspx","課程"],
 ["official-portfolio","PORTAL","myNTUNHS／ePortfolio","https://system8.ntunhs.edu.tw/myNTUNHS_student/Modules/Main/Index_student.aspx?first=true","學習"],
 ["official-iclass","PORTAL","iClass 官方入口","https://iclass.ntunhs.edu.tw/","學習"],
 ["official-calendar","PORTAL","校方行事曆","https://reg-acad.ntunhs.edu.tw/p/412-1039-255.php?Lang=zh-tw","資訊入口"],
 ["library-index","LIBRARY","圖書與學習資源官方服務索引",source,"官方索引"],
 ["life-parking","LIFE","校園停車資訊","https://general-ga.ntunhs.edu.tw/p/403-1057-2249.php?Lang=zh-tw","交通"],
 ["life-services","LIFE","學生生活服務官方索引",source,"常用服務"],
 ];
 for(const [id,kind,title,url,category]of links)await db.campusResource.upsert({where:{id},update:{},create:{id,kind,title,url,category,description:"已核對官方頁面用途；將離開本站，在新分頁開啟。本站不接收學校帳密。",sourceUrl:source,sourceStatus:"VERIFIED",verifiedAt:checked}});
 for(const [id,title,campus,address,x,y]of [["map-main","校本部","校本部","臺北市北投區明德路365號",30,35],["map-city","城區部","城區部","臺北市萬華區內江街89號",68,70]]as const)await db.campusResource.upsert({where:{id},update:{},create:{id,kind:"MAP",title,campus,address,category:"校區",description:"此圖為位置示意，不作實際導航。地址來自校方公開在校學生頁。",sourceUrl:source,url:source,sourceStatus:"VERIFIED",verifiedAt:checked,positionX:x,positionY:y}});
 if(demo){
 for(let i=1;i<=6;i++)await db.venue.upsert({where:{id:`test-venue-${i}`},update:{},create:{id:`test-venue-${i}`,name:`本站測試空間 ${i}（未連接校方）`,description:"只供本站預約流程練習，不代表實際校內可預約場地。",capacity:4+i*2,campus:i%2?"校本部測試區":"城區部測試區"}});
 for(const [id,kind,title,category]of [["library-guide","LIBRARY","本站閱讀清單使用說明","學習指南"],["life-food","LIFE","餐飲資訊待核實清單","餐飲"]])await db.campusResource.upsert({where:{id},update:{},create:{id,kind,title,category,description:"本條目為私人平台整理功能示範，未核實資訊不提供外部連結；可由管理員補充已核實來源。",sourceStatus:"UNVERIFIED"}});
 }
}
