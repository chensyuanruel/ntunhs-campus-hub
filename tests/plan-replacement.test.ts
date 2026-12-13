import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {db} from '../src/lib/db';
import {demoLogin,AppError} from '../src/lib/security';
import {createPlan,mutatePlan,ownedPlan} from '../src/lib/plans';
import {conflictIntersections,replacementPreview,replacePlanCourses,scheduleKnown} from '../src/lib/plan-replacement';
const meeting={weekday:1,startMinute:490,endMinute:540,periodsJson:'[{"startMinute":490,"endMinute":540}]',weeksJson:'[1,2,3]',campus:'測試',room:'測試'};
after(()=>db.$disconnect());
test('衝堂交集包含全部時段及週次；前後半學期不衝突',()=>{
 assert.equal(conflictIntersections([{...meeting,weeksJson:'[1,2,3,4,5,6,7,8,9]'}],[{...meeting,weeksJson:'[10,11,12,13,14,15,16,17,18]'}]).length,0);
 const hits=conflictIntersections([meeting,{...meeting,weekday:3}],[{...meeting,weeksJson:'[2,3,4]'},{...meeting,weekday:3}]);
 assert.equal(hits.length,2);assert.deepEqual(hits[0].weeks,[2,3]);assert.equal(scheduleKnown([{...meeting,weeksJson:'[]'}]),false);
});
test('整批替換、所有權、過期預覽與資料庫失敗回滾',async()=>{
 assert.ok(process.env.DATABASE_URL?.includes('p1-test.db'),'只能使用隔離測試資料庫');
 const actor=await demoLogin('student-a'),other=await demoLogin('student-b');
 const term=await db.term.findFirstOrThrow({where:{active:true}}),department=await db.department.findFirstOrThrow();
 const prefix='replace-'+randomUUID();let planId='';
 const create=async(name:string,meetings:typeof meeting[])=>db.course.create({data:{id:prefix+name,code:prefix+name,name,termId:term.id,departmentId:department.id,credits:2,scheduleVerified:true,sourceKind:'LOCAL_CATALOG',meetings:{create:meetings.map(m=>({id:randomUUID(),...m}))}}});
 try{
  const first=await create('first',[meeting]),second=await create('second',[{...meeting,weekday:3}]);
  const candidate=await create('candidate',[meeting,{...meeting,weekday:3}]),unknown=await create('unknown',[{...meeting,weeksJson:'[]'}]);
  const plan=await createPlan(actor,{termId:term.id,name:'原子替換驗證',requestKey:randomUUID()});planId=plan.id;
  await mutatePlan(actor,planId,{operation:'add',courseId:first.id,version:1});await mutatePlan(actor,planId,{operation:'add',courseId:second.id,version:2});
  await assert.rejects(()=>replacementPreview(other,planId,candidate.id),e=>e instanceof AppError&&e.status===404);
  await assert.rejects(()=>replacementPreview(actor,planId,unknown.id),e=>e instanceof AppError&&e.code==='SCHEDULE_UNKNOWN');
  const preview=await replacementPreview(actor,planId,candidate.id);assert.equal(preview.conflicts.length,2);
  assert.equal((await ownedPlan(actor,planId)).items.length,2,'僅預覽不寫入');
  await db.course.update({where:{id:candidate.id},data:{version:{increment:1}}});
  const stale={version:preview.planVersion,courseId:candidate.id,previewToken:preview.previewToken};
  await assert.rejects(()=>replacePlanCourses(actor,planId,stale),e=>e instanceof AppError&&e.status===409);
  let fresh=await replacementPreview(actor,planId,candidate.id);
  // A real SQLite constraint failure occurs after deletions and version update.
  // Fixed trigger SQL runs exclusively in the isolated test database.
  await db.$executeRawUnsafe('CREATE TEMP TRIGGER replacement_rollback_test BEFORE INSERT ON PlanItem BEGIN SELECT RAISE(ABORT, \'injected isolated failure\'); END');
  try{await assert.rejects(()=>replacePlanCourses(actor,planId,{version:fresh.planVersion,courseId:candidate.id,previewToken:fresh.previewToken}));}
  finally{await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS replacement_rollback_test');}
  const preserved=await ownedPlan(actor,planId);assert.equal(preserved.version,fresh.planVersion);assert.deepEqual(new Set(preserved.items.map(i=>i.courseId)),new Set([first.id,second.id]));
  fresh=await replacementPreview(actor,planId,candidate.id);
  const saved=await replacePlanCourses(actor,planId,{version:fresh.planVersion,courseId:candidate.id,previewToken:fresh.previewToken});
  assert.deepEqual(saved.items.map(i=>i.courseId),[candidate.id]);assert.equal(saved.version,fresh.planVersion+1);
 }finally{if(planId)await db.plan.delete({where:{id:planId}});await db.course.deleteMany({where:{id:{startsWith:prefix}}});}
});
