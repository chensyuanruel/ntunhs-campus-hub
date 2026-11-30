import {periodsOf} from "./course-time";
import { z } from "zod";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";
export const courseInclude={department:true,term:true,meetings:{orderBy:[{weekday:"asc"},{startMinute:"asc"}]},teaching:{include:{teacher:{select:{displayName:true}}}}} satisfies Prisma.CourseInclude;
export type CatalogCourse=Prisma.CourseGetPayload<{include:typeof courseInclude}>;
export const querySchema=z.object({
 q:z.string().trim().max(100).default(""),termId:z.string().max(60).default(""),departmentId:z.string().max(60).default(""),grade:z.enum(["","1","2","3","4"]).default(""),weekday:z.enum(["","1","2","3","4","5","6","7"]).default(""),
 start:z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/).default(""),end:z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/).default(""),credits:z.enum(["","0","1","2","3","4","5","6","7","8","9","10"]).default(""),kind:z.enum(["","required","elective"]).default(""),available:z.enum(["","1"]).default(""),sort:z.enum(["code","name","credits-asc","credits-desc"]).default("code"),page:z.coerce.number().int().min(1).max(9999).default(1),
}).refine(q=>!q.start||!q.end||q.start<q.end,"開始時間必須早於結束時間。");
export type CourseQuery=z.infer<typeof querySchema>;
export const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
export async function catalog(input:unknown){
 const query=querySchema.parse(input);
 const where:Prisma.CourseWhereInput={active:true};
 if(query.termId)where.termId=query.termId;if(query.departmentId)where.departmentId=query.departmentId;if(query.grade)where.grade=Number(query.grade);if(query.credits)where.credits=Number(query.credits);if(query.kind)where.required=query.kind==="required";
 if(query.q)where.OR=[{name:{contains:query.q}},{code:{contains:query.q}},{sourceTeachers:{contains:query.q}}];
 let rows=await db.course.findMany({where});
 if(query.weekday||query.start||query.end){const meetings=await db.courseMeeting.findMany({where:{course:where}});const matches=new Set(meetings.filter(m=>(!query.weekday||m.weekday===Number(query.weekday))&&periodsOf(m).some(p=>(!query.start||p.endMinute>minutes(query.start))&&(!query.end||p.startMinute<minutes(query.end)))).map(m=>m.courseId));rows=rows.filter(c=>matches.has(c.id));}
 if(query.available)rows=rows.filter(c=>c.capacity!==null&&c.selectedCount!==null&&c.selectedCount<c.capacity);
 rows.sort((a,b)=>{if(query.sort==="name")return a.name.localeCompare(b.name,"zh-Hant")||a.id.localeCompare(b.id);if(query.sort.startsWith("credits")){const diff=query.sort==="credits-asc"?a.credits-b.credits:b.credits-a.credits;if(diff)return diff;}return a.code.localeCompare(b.code)||a.id.localeCompare(b.id);});
 const total=rows.length,totalPages=Math.max(1,Math.ceil(total/10)),page=Math.min(query.page,totalPages);
 const ids=rows.slice((page-1)*10,page*10).map(c=>c.id);const full=await db.course.findMany({where:{id:{in:ids}},include:courseInclude});return {query,courses:ids.map(id=>full.find(c=>c.id===id)!),total,totalPages,page};
}
export function queryLink(query:CourseQuery,page:number){const params=new URLSearchParams();for(const [key,value]of Object.entries({...query,page})){if(value!==""&&!(key==="page"&&value===1))params.set(key,String(value));}return `/courses?${params}`;}
export async function catalogOptions(){const [terms,departments]=await Promise.all([db.term.findMany({where:{active:true},orderBy:{startAt:"asc"}}),db.department.findMany({orderBy:{id:"asc"}})]);return {terms,departments};}
