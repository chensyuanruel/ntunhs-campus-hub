import {periodsOf} from "./course-time";
import { z } from "zod";
import { db } from "./db";
import { availabilityMatch, courseSearchScore, parseFreeSlots } from './course-search';
import { AppError } from './security';
import type { Prisma } from "@/generated/prisma/client";
export const courseInclude={department:true,term:true,meetings:{orderBy:[{weekday:"asc"},{startMinute:"asc"}]},teaching:{include:{teacher:{select:{displayName:true}}}}} satisfies Prisma.CourseInclude;
export type CatalogCourse=Prisma.CourseGetPayload<{include:typeof courseInclude}>;
export const querySchema=z.object({
 q:z.string().trim().max(100).default(""),termId:z.string().max(60).default(""),departmentId:z.string().max(60).default(""),grade:z.enum(["","1","2","3","4"]).default(""),weekday:z.enum(["","1","2","3","4","5","6","7"]).default(""),
 start:z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/).default(""),end:z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/).default(""),credits:z.enum(["","0","1","2","3","4","5","6","7","8","9","10"]).default(""),kind:z.enum(["","required","elective"]).default(""),available:z.enum(["","1"]).default(""),sort:z.enum(["code","name","credits-asc","credits-desc"]).default("code"),page:z.coerce.number().int().min(1).max(9999).default(1),
 freeOnly:z.enum(['','1']).default(''),freeSlots:z.string().max(600).default('').refine(value => {try {parseFreeSlots(value);return true;}catch{return false;}},'空堂格格式不正確。'),catalogVersion:z.string().max(200).default(''),
}).refine(q=>!q.start||!q.end||q.start<q.end,"開始時間必須早於結束時間。").refine(q=>q.freeOnly!=='1'||!!q.freeSlots,'請先勾選至少一個空堂格。');
export type CourseQuery=z.infer<typeof querySchema>;
export const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
export async function readCatalogVersion(tx: Prisma.TransactionClient = db) {
 const published=await tx.auditLog.findFirst({where:{action:{in:['CATALOG_PUBLISHED','PUBLIC_COURSE_VISIBILITY_UPDATED']}},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{id:true,targetId:true}});
 const snapshot=await tx.publicCourseImport.findFirst({orderBy:[{verifiedAt:'desc'},{id:'desc'}],select:{contentHash:true}});
 return `${snapshot?`public:${snapshot.contentHash}`:'catalog:empty'}:${published?.id??'initial'}`;
}
export async function catalog(input:unknown){
 const query=querySchema.parse(input);
 return db.$transaction(async tx=>{
 const catalogVersion=await readCatalogVersion(tx);
 if(query.catalogVersion&&query.catalogVersion!==catalogVersion)throw new AppError(409,'CATALOG_STALE','課程目錄已更新，請重新查詢後再操作。');
 const where:Prisma.CourseWhereInput={active:true};
 if(query.termId)where.termId=query.termId;if(query.departmentId)where.departmentId=query.departmentId;if(query.grade)where.grade=Number(query.grade);if(query.credits)where.credits=Number(query.credits);if(query.kind)where.required=query.kind==="required";
 let rows=await tx.course.findMany({where,include:{meetings:true}});
 const scores=new Map<string,number>();
 if(query.q)rows=rows.filter(course=>{const score=courseSearchScore(query.q,course);if(score===null)return false;scores.set(course.id,score);return true;});
 if(query.weekday||query.start||query.end)rows=rows.filter(c=>c.meetings.some(m=>(!query.weekday||m.weekday===Number(query.weekday))&&periodsOf(m).some(p=>(!query.start||p.endMinute>minutes(query.start))&&(!query.end||p.startMinute<minutes(query.end)))));
 if(query.available)rows=rows.filter(c=>c.capacity!==null&&c.selectedCount!==null&&c.selectedCount<c.capacity);
 const availability={excludedUnknown:0,excludedOutside:0,reasons:[] as {id:string;name:string;reason:string}[]};
 if(query.freeOnly==='1'){
  const cells=new Set(parseFreeSlots(query.freeSlots));
  rows=rows.filter(c=>{const match=availabilityMatch(c,cells);if(!match.matches){if(match.unknown)availability.excludedUnknown++;else availability.excludedOutside++;if(availability.reasons.length<8)availability.reasons.push({id:c.id,name:c.name,reason:match.reason});}return match.matches;});
 }
 rows.sort((a,b)=>{if(query.q){const rank=(scores.get(a.id)??0)-(scores.get(b.id)??0);if(rank)return rank;}if(query.sort==="name")return a.name.localeCompare(b.name,"zh-Hant")||a.id.localeCompare(b.id);if(query.sort.startsWith("credits")){const diff=query.sort==="credits-asc"?a.credits-b.credits:b.credits-a.credits;if(diff)return diff;}return a.code.localeCompare(b.code)||a.id.localeCompare(b.id);});
 const suggestions=query.q?Array.from(new Map(rows.map(c=>[c.name,{id:c.id,name:c.name}])).values()).slice(0,5):[];
 const total=rows.length,totalPages=Math.max(1,Math.ceil(total/10)),page=Math.min(query.page,totalPages);
 const ids=rows.slice((page-1)*10,page*10).map(c=>c.id);const full=await tx.course.findMany({where:{id:{in:ids}},include:courseInclude});return {query,courses:ids.map(id=>full.find(c=>c.id===id)!),total,totalPages,page,catalogVersion,suggestions,availability,searchMode:'basic-fuzzy' as const};
 },{maxWait:1500,timeout:5000});
}
export function queryLink(query:CourseQuery,page:number){const params=new URLSearchParams();for(const [key,value]of Object.entries({...query,page})){if(value!==""&&!(key==="page"&&value===1))params.set(key,String(value));}return `/courses?${params}`;}
export async function catalogOptions(){const [terms,departments]=await Promise.all([db.term.findMany({where:{active:true},orderBy:{startAt:"asc"}}),db.department.findMany({orderBy:{id:"asc"}})]);return {terms,departments};}
