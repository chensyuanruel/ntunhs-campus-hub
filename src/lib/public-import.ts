import {createHash} from "node:crypto";
import {z} from "zod";
import type {PrismaClient} from "@/generated/prisma/client";
import {PUBLIC_SOURCE_URL} from "./public-data";
const periodSchema=z.object({period:z.number().int().min(1).max(30),startMinute:z.number().int().min(0).max(1439),endMinute:z.number().int().min(1).max(1440)}).strict().refine(p=>p.startMinute<p.endMinute);
const scheduleSchema=z.object({weekday:z.number().int().min(1).max(7).nullable(),periodLabel:z.string().max(500),timeText:z.string().max(2000),periods:z.array(periodSchema).max(30),room:z.string().max(200),roomName:z.string().max(500)}).strict();
const courseSchema=z.object({sourceKey:z.string().min(1).max(100),term:z.string().regex(/^\d{3}[12]$/),code:z.string().regex(/^[A-Za-z0-9_-]{5,80}$/),subjectCode:z.string().max(100),name:z.string().min(1).max(300),department:z.string().min(1).max(300),grade:z.string().max(30),classGroup:z.string().max(60),className:z.string().max(300),teachers:z.string().max(1000),credits:z.number().min(0).max(30).nullable(),courseType:z.string().max(100),publishedCount:z.number().int().min(0).max(10000).nullable(),weeksText:z.string().max(1000),notes:z.string().max(20000),schedules:z.array(scheduleSchema).max(50)}).strict();
export const publicSnapshotSchema=z.object({schemaVersion:z.literal(1),term:z.string().regex(/^\d{3}[12]$/),termLabel:z.string().min(1).max(60),sourceUrl:z.literal(PUBLIC_SOURCE_URL),verifiedAt:z.string().datetime({offset:true}),sha256:z.string().regex(/^[a-f0-9]{64}$/),sourceRowCount:z.number().int().positive(),courseCount:z.number().int().positive(),meetingCount:z.number().int().nonnegative(),courses:z.array(courseSchema).min(1).max(10000)}).strict().superRefine((data,context)=>{
 if(data.courseCount!==data.courses.length||data.meetingCount!==data.courses.reduce((n,c)=>n+c.schedules.length,0)||data.sourceRowCount<data.courseCount)context.addIssue({code:"custom",message:"來源筆數不一致"});
 if(data.courses.some(c=>c.term!==data.term)||new Set(data.courses.map(c=>c.sourceKey)).size!==data.courses.length||new Set(data.courses.map(c=>c.code)).size!==data.courses.length)context.addIssue({code:"custom",message:"學期或課程全碼重複"});
});
export async function importPublicSnapshot(client:PrismaClient,input:unknown){
 const data=publicSnapshotSchema.parse(input);const contentHash=createHash("sha256").update(JSON.stringify(data.courses)).digest("hex");
 return client.$transaction(async tx=>{
  const previous=await tx.publicCourseImport.findUnique({where:{term_contentHash:{term:data.term,contentHash}}});
  if(previous){if(new Date(data.verifiedAt)>previous.verifiedAt)return tx.publicCourseImport.update({where:{id:previous.id},data:{verifiedAt:new Date(data.verifiedAt),sourceHash:data.sha256}});return previous;}
  const run=await tx.publicCourseImport.create({data:{term:data.term,termLabel:data.termLabel,sourceUrl:data.sourceUrl,verifiedAt:new Date(data.verifiedAt),sourceHash:data.sha256,contentHash,sourceRowCount:data.sourceRowCount,courseCount:data.courseCount,meetingCount:data.meetingCount}});
  const courses=data.courses.map(c=>{const {schedules,...fields}=c;return {id:`public-${data.term}-${c.code}-${contentHash.slice(0,10)}`,importId:run.id,...fields,scheduleCount:schedules.length};});
  const meetings=data.courses.flatMap(c=>c.schedules.map((s,index)=>{const {periods,...fields}=s;return {id:`public-${data.term}-${c.code}-${contentHash.slice(0,10)}-${index}`,courseId:`public-${data.term}-${c.code}-${contentHash.slice(0,10)}`,periodsJson:JSON.stringify(periods),...fields};}));
  for(let i=0;i<courses.length;i+=100)await tx.publicCourse.createMany({data:courses.slice(i,i+100)});
  for(let i=0;i<meetings.length;i+=100)await tx.publicCourseMeeting.createMany({data:meetings.slice(i,i+100)});
  return run;
 },{timeout:30000});
}
