import {z} from "zod";
import {db} from "./db";
import {minutes} from "./catalog";
import type {PublicPeriod} from "./public-data";
import type {Prisma} from "@/generated/prisma/client";
export const publicInclude={import:true,meetings:{orderBy:[{weekday:"asc"},{id:"asc"}]}} satisfies Prisma.PublicCourseInclude;
export type PublicCourseView=Prisma.PublicCourseGetPayload<{include:typeof publicInclude}>;
export const publicQuerySchema=z.object({q:z.string().trim().max(100).default(""),term:z.string().regex(/^$|^\d{3}[12]$/).default(""),department:z.string().max(300).default(""),grade:z.string().regex(/^$|^[1-7]$/).default(""),weekday:z.string().regex(/^$|^[1-7]$/).default(""),start:z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/).default(""),end:z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/).default(""),page:z.coerce.number().int().min(1).max(10000).default(1)}).refine(q=>!q.start||!q.end||q.start<q.end);
export type PublicQuery=z.infer<typeof publicQuerySchema>;
export function publicPageLink(query:PublicQuery,page:number){const p=new URLSearchParams();for(const [key,value]of Object.entries({...query,page})){if(value!=="")p.set(key,String(value));}return `/courses/public?${p}`;}
export async function publicCatalog(input:unknown){
 const query=publicQuerySchema.parse(input);const run=await db.publicCourseImport.findFirst({where:query.term?{term:query.term}:{},orderBy:[{verifiedAt:"desc"},{createdAt:"desc"}]});
 if(!run)return {run:null,query,courses:[],total:0,page:1,totalPages:1,departments:[] as string[]};
 const where:Prisma.PublicCourseWhereInput={importId:run.id};
 if(query.department)where.department=query.department;if(query.grade)where.grade=query.grade;
 if(query.q)where.OR=[{name:{contains:query.q}},{code:{contains:query.q}},{subjectCode:{contains:query.q}},{teachers:{contains:query.q}},{className:{contains:query.q}}];
 let rows=await db.publicCourse.findMany({where,select:{id:true,code:true},orderBy:{code:"asc"}});
 if(query.weekday||query.start||query.end){
  const meetings=await db.publicCourseMeeting.findMany({where:{course:where,...(query.weekday?{weekday:Number(query.weekday)}:{})},select:{courseId:true,periodsJson:true}});
  const matching=new Set(meetings.filter(m=>!(query.start||query.end)||(JSON.parse(m.periodsJson) as PublicPeriod[]).some(p=>(!query.start||p.endMinute>minutes(query.start))&&(!query.end||p.startMinute<minutes(query.end)))).map(m=>m.courseId));
  rows=rows.filter(c=>matching.has(c.id));
 }
 const departments=(await db.publicCourse.findMany({where:{importId:run.id},select:{department:true},distinct:["department"],orderBy:{department:"asc"}})).map(c=>c.department);
 const total=rows.length,totalPages=Math.max(1,Math.ceil(total/20)),page=Math.min(query.page,totalPages);
 const ids=rows.slice((page-1)*20,page*20).map(c=>c.id);
 const courses=ids.length?await db.publicCourse.findMany({where:{importId:run.id,id:{in:ids}},include:publicInclude,orderBy:{code:"asc"}}):[];
 return {run,query,courses,total,page,totalPages,departments};
}
