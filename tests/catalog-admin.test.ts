import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {readCatalogVersion} from '../src/lib/catalog';
import { db, createDb } from '../src/lib/db';
import { demoLogin, AppError } from '../src/lib/security';
import { previewCatalog, confirmCatalog } from '../src/lib/course-management';
import { parseCourseImport, parseCsv, CATALOG_PERIODS } from '../src/lib/course-import';
import { createPlan, mutatePlan, ownedPlan } from '../src/lib/plans';
import {syncLocal} from '../src/lib/service-actions';
if(!process.env.DATABASE_URL?.includes('p1-test.db'))throw new Error('本測試只允許隔離p1-test.db');
after(()=>db.$disconnect());
const prefix=`catalog-test-${randomUUID()}`;
const termId='ntunhs-1151';
const forbidden=(fn:()=>Promise<unknown>,status:number)=>assert.rejects(fn,e=>e instanceof AppError&&e.status===status);
async function fixture(code:string){const department=await db.department.findFirstOrThrow();return {operation:'upsert' as const,code,name:'課程維護回歸',departmentId:department.id,credits:2,grade:1,className:'測試班',required:false,teachers:'本站測試教師',description:'只在隔離資料庫',meetings:[{weekday:1,periods:[1,3],weeks:[1,3],campus:'本站測試',room:'測試室'}]};}
async function cleanup(){const ids=(await db.course.findMany({where:{code:{startsWith:prefix}},select:{id:true}})).map(c=>c.id);await db.planItem.deleteMany({where:{courseId:{in:ids}}});await db.course.deleteMany({where:{id:{in:ids}}});}

test('CSV保留引用逗號與換行，非法引號／週次拒絕',()=>{
  const result=parseCourseImport('code,name,departmentId,credits,weekday,periods,weeks,room\r\nA,"資料,分析",D,0,1,1-2,1-18,"第一行\n第二行"','csv') as {name:string;credits:number;meetings:{room:string}[]}[];
  assert.equal(result[0].name,'資料,分析');assert.equal(result[0].credits,0);assert.match(result[0].meetings[0].room,/\n/);
  const mapped=parseCourseImport('課號,課名,系所,學分,星期,節次,週次\nA,B,D,2,1,1,1-18','csv',{'課號':'code','課名':'name','系所':'departmentId','學分':'credits','星期':'weekday','節次':'periods','週次':'weeks'}) as {code:string}[];assert.equal(mapped[0].code,'A');
 assert.throws(()=>parseCsv('code,"unfinished'),/引號未關閉/);
  assert.throws(()=>parseCourseImport('code,name,departmentId,credits,weekday,periods,weeks,room\nA,B,D,2,1,1,19,R','csv'),/18/);
});
test('學生不能預覽或發布，錯誤學期不猜測替代',async()=>{
 const student=await demoLogin('student-a'),admin=await demoLogin('admin');const input={termId,requestKey:randomUUID(),rows:[await fixture(prefix+'-roles')]};
 await forbidden(()=>previewCatalog(student,input),403);await forbidden(()=>confirmCatalog(student,{jobId:'x',previewToken:'0'.repeat(64)}),403);
 await forbidden(()=>previewCatalog(admin,{...input,termId:'unknown-term'}),422);
});
test('批次中途資料庫失敗會回滾；跨範圍重送不會破壞匯入紀錄',async()=>{
 const admin=await demoLogin('admin');const key=randomUUID(),rows=[await fixture(prefix+'-rollback-a'),await fixture(prefix+'-rollback-b')];
 const preview=await previewCatalog(admin,{termId,requestKey:key,rows});
 await forbidden(()=>syncLocal(admin,{requestKey:key}),409);
 assert.equal((await db.syncJob.findUniqueOrThrow({where:{id:preview.id}})).status,'preview');
 const before=await readCatalogVersion();
 await db.$executeRawUnsafe("CREATE TEMP TRIGGER catalog_rollback_test BEFORE INSERT ON Course WHEN NEW.code LIKE '%-rollback-b' BEGIN SELECT RAISE(ABORT, 'injected isolated failure'); END");
 try{await assert.rejects(()=>confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken}));}
 finally{await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS catalog_rollback_test');}
 assert.equal(await db.course.count({where:{code:{in:rows.map(r=>r.code)}}}),0);
 assert.equal(await readCatalogVersion(),before);assert.equal((await db.syncJob.findUniqueOrThrow({where:{id:preview.id}})).status,'preview');
});
test('逐列錯誤阻擋整批，不會先寫入有效列或覆寫公開來源',async()=>{
 const admin=await demoLogin('admin');const first=await fixture(prefix+'-invalid');const before=await db.course.count();
 const publicCourse=await db.course.findFirstOrThrow({where:{sourceKind:'PUBLIC'}});
 const preview=await previewCatalog(admin,{termId,requestKey:randomUUID(),rows:[first,{...first,code:publicCourse.code,version:publicCourse.version},{...first,code:prefix+'-period',meetings:[{weekday:8,periods:[15],weeks:[19],campus:'x',room:'x'}]}]});
 assert.equal(preview.valid,false);assert.equal(preview.results.length,3);assert.ok(preview.results[1].errors.some(s=>s.includes('公開來源')));assert.ok(preview.results[2].errors.length);
 await forbidden(()=>confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken}),422);assert.equal(await db.course.count(),before);
});
test('預覽可持久讀回；同識別碼重試相同內容，異內容拒絕；發布保留逐節與週次並可加入方案',async()=>{
 const admin=await demoLogin('admin'),student=await demoLogin('student-a');const row=await fixture(prefix+'-publish'),requestKey=randomUUID();let planId='';
 try{
  const preview=await previewCatalog(admin,{termId,requestKey,rows:[row]});assert.equal(preview.status,'preview');assert.equal(await db.course.count({where:{code:row.code}}),0);
  const fresh=createDb(process.env.DATABASE_URL!);assert.equal((await fresh.syncJob.findUniqueOrThrow({where:{id:preview.id}})).scope,'COURSE_CATALOG_IMPORT');await fresh.$disconnect();
  assert.equal((await previewCatalog(admin,{termId,requestKey,rows:[row]})).id,preview.id);
  await forbidden(()=>previewCatalog(admin,{termId,requestKey,rows:[{...row,name:'不同內容'}]}),409);
  const done=await confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken});assert.equal(done.counts.created,1);assert.ok(done.catalogVersion);assert.equal(done.catalogVersion,await readCatalogVersion());
  const again=await confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken});assert.equal(again.catalogVersion,done.catalogVersion);assert.equal(await db.auditLog.count({where:{action:'CATALOG_PUBLISHED',targetId:preview.id}}),1);
  const course=await db.course.findUniqueOrThrow({where:{termId_code:{termId,code:row.code}},include:{meetings:true}});assert.equal(course.scheduleVerified,true);assert.equal(course.sourceKind,'LOCAL_CATALOG');assert.deepEqual(JSON.parse(course.meetings[0].weeksJson),[1,3]);assert.deepEqual(JSON.parse(course.meetings[0].periodsJson),[1,3].map(p=>({startMinute:CATALOG_PERIODS[p-1][0],endMinute:CATALOG_PERIODS[p-1][1]})));
  const plan=await createPlan(student,{name:'課程匯入後方案',termId,requestKey:randomUUID()});planId=plan.id;await mutatePlan(student,plan.id,{operation:'add',courseId:course.id,version:plan.version});assert.equal((await ownedPlan(student,plan.id)).items[0].courseId,course.id);
 }finally{if(planId)await db.plan.delete({where:{id:planId}});await cleanup();}
});
test('版本改變拒絕整批，不會部分新增；軟下架保留課程與既有方案關聯',async()=>{
 const admin=await demoLogin('admin'),student=await demoLogin('student-a');const row=await fixture(prefix+'-stale');let planId='';
 try{
  let preview=await previewCatalog(admin,{termId,requestKey:randomUUID(),rows:[row]});await confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken});let course=await db.course.findUniqueOrThrow({where:{termId_code:{termId,code:row.code}}});
  preview=await previewCatalog(admin,{termId,requestKey:randomUUID(),rows:[{...row,version:course.version,name:'新課名'},await fixture(prefix+'-no-partial')]});await db.course.update({where:{id:course.id},data:{version:{increment:1}}});
  await forbidden(()=>confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken}),409);assert.equal(await db.course.count({where:{code:prefix+'-no-partial'}}),0);assert.equal((await db.course.findUniqueOrThrow({where:{id:course.id}})).name,row.name);
  course=await db.course.findUniqueOrThrow({where:{id:course.id}});const plan=await createPlan(student,{name:'下架保留測試',termId,requestKey:randomUUID()});planId=plan.id;await mutatePlan(student,plan.id,{operation:'add',courseId:course.id,version:plan.version});
  preview=await previewCatalog(admin,{termId,requestKey:randomUUID(),rows:[{operation:'archive',code:course.code,version:course.version}]});await confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken});assert.equal((await db.course.findUniqueOrThrow({where:{id:course.id}})).active,false);assert.equal((await ownedPlan(student,plan.id)).items.length,1);assert.ok((await ownedPlan(student,plan.id)).items.length);
 }finally{if(planId)await db.plan.delete({where:{id:planId}});await cleanup();}
});
test('預覽綁定持有人及期限，跨工作scope識別碼不覆寫',async()=>{
 const admin=await demoLogin('admin'),other=await db.user.create({data:{id:randomUUID(),username:prefix+'-other-admin',displayName:'測試管理員',role:'ADMIN',isDemo:true}});const row=await fixture(prefix+'-owner');
 try{
  const preview=await previewCatalog(admin,{termId,requestKey:randomUUID(),rows:[row]});await forbidden(()=>confirmCatalog(other,{jobId:preview.id,previewToken:preview.previewToken}),404);await forbidden(()=>confirmCatalog(admin,{jobId:preview.id,previewToken:'0'.repeat(64)}),409);
  const job=await db.syncJob.findUniqueOrThrow({where:{id:preview.id}});const receipt=JSON.parse(job.summary);receipt.createdAt=new Date(Date.now()-31*60000).toISOString();await db.syncJob.update({where:{id:job.id},data:{summary:JSON.stringify(receipt)}});await forbidden(()=>confirmCatalog(admin,{jobId:preview.id,previewToken:preview.previewToken}),409);
  const key=randomUUID();const existing=await db.syncJob.create({data:{userId:admin.id,requestKey:key,scope:'LOCAL_TEST_NOTIFICATIONS',status:'success'}});await forbidden(()=>previewCatalog(admin,{termId,requestKey:key,rows:[row]}),409);assert.equal((await db.syncJob.findUniqueOrThrow({where:{id:existing.id}})).scope,'LOCAL_TEST_NOTIFICATIONS');
 }finally{await db.user.delete({where:{id:other.id}});await cleanup();}
});
