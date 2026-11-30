import {test,after} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {db} from "../src/lib/db";
import {publicSnapshotSchema,importPublicSnapshot} from "../src/lib/public-import";
import {publicCatalog} from "../src/lib/public-catalog";
import {PUBLIC_SOURCE_URL} from "../src/lib/public-data";
import {demoLogin} from "../src/lib/security";
import {createPlan,mutatePlan} from "../src/lib/plans";
after(()=>db.$disconnect());
const fixture=async()=>publicSnapshotSchema.parse(JSON.parse(await readFile("data/public-courses/1151.json","utf8")));
test("public data is validated, provenance retained, no teacher accounts or simulation courses created",async()=>{
 const data=await fixture();assert.equal(data.courseCount,1274);assert.equal(data.meetingCount,1391);assert.equal(data.sourceUrl,PUBLIC_SOURCE_URL);
 assert.equal(await db.user.count(),5);assert.equal(await db.course.count(),1274);
 const run=await importPublicSnapshot(db,data);assert.equal(run.sourceHash,data.sha256);assert.equal(run.verifiedAt.toISOString(),new Date(data.verifiedAt).toISOString());assert.equal(await db.publicCourse.count({where:{importId:run.id}}),data.courseCount);assert.equal(await db.publicCourseMeeting.count({where:{course:{importId:run.id}}}),data.meetingCount);
 assert.ok(data.courses.some(c=>c.schedules.length>1));assert.ok(data.courses.some(c=>c.weeksText.includes("1,3,5")));assert.ok(data.courses.some(c=>c.weeksText.includes("1~9")));
 assert.equal(JSON.stringify(data).includes("__VIEWSTATE"),false);assert.equal(JSON.stringify(data).includes("hidKEY"),false);
});
test("snapshot replay is idempotent and does not backdate verification",async()=>{
 const data=await fixture();const first=await importPublicSnapshot(db,data),before=await db.publicCourseImport.count();const again=await importPublicSnapshot(db,data);assert.equal(again.id,first.id);assert.equal(await db.publicCourseImport.count(),before);
 const older=await importPublicSnapshot(db,{...data,verifiedAt:"2020-01-01T00:00:00Z"});assert.equal(older.verifiedAt.toISOString(),first.verifiedAt.toISOString());
});
test("invalid source, empty payload, count mismatch, duplicate IDs and bad time leave data intact",async()=>{
 const data=await fixture(),before=await db.publicCourseImport.count(),records=await db.publicCourse.count();
 for(const bad of [{...data,sourceUrl:"https://example.com/private"},{...data,courses:[]},{...data,courseCount:1},{...data,courses:[...data.courses,data.courses[0]],courseCount:data.courseCount+1}])await assert.rejects(()=>importPublicSnapshot(db,bad));
 const bad=structuredClone(data);bad.courses[0].schedules[0].periods[0].endMinute=bad.courses[0].schedules[0].periods[0].startMinute;await assert.rejects(()=>importPublicSnapshot(db,bad));assert.equal(await db.publicCourseImport.count(),before);assert.equal(await db.publicCourse.count(),records);
});
test("public filters preserve real weekdays, per-period breaks and original weeks",async()=>{
 const data=await fixture(),first=data.courses[0],meeting=first.schedules[0];
 const result=await publicCatalog({term:data.term,q:first.code,weekday:String(meeting.weekday),start:"08:15",end:"08:20"});assert.equal(result.total,1);assert.equal(result.courses[0].name,first.name);assert.equal(result.courses[0].teachers,first.teachers);assert.equal(result.courses[0].weeksText,first.weeksText);
 assert.equal((await publicCatalog({term:data.term,q:first.code,weekday:String(meeting.weekday),start:"09:00",end:"09:10"})).total,0);
 assert.equal((await publicCatalog({term:data.term,q:first.code,weekday:"7"})).total,0);
 const multi=data.courses.find(c=>c.schedules.length>1)!;const row=(await publicCatalog({q:multi.code,term:data.term})).courses[0];assert.equal(row.meetings.length,multi.schedules.length);
 assert.equal((await publicCatalog({term:"1141"})).run,null);assert.equal((await publicCatalog({q:"not-real-public-course"})).total,0);
 const page=await publicCatalog({term:data.term,page:2});assert.equal(page.courses.length,20);assert.deepEqual(page.courses.map(c=>c.id),(await publicCatalog({term:data.term,page:2})).courses.map(c=>c.id));
});
test("public snapshot cannot be mistaken for an executable simulation course",async()=>{
 const actor=await demoLogin("student-a"),course=await db.publicCourse.findFirstOrThrow();const plan=await createPlan(actor,{name:"public-data isolation",termId:"ntunhs-1151",requestKey:randomUUID()});
 try{await assert.rejects(()=>mutatePlan(actor,plan.id,{operation:"add",version:plan.version,courseId:course.id}),error=>error instanceof Error&&error.message.includes("找不到"));assert.equal(await db.planItem.count({where:{planId:plan.id}}),0);}finally{await mutatePlan(actor,plan.id,{operation:"delete",version:plan.version});}
});
