import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from './db';
import {readCatalogVersion} from './catalog';
import { AppError, requireRole, type Actor } from './security';
import type { Prisma } from '@/generated/prisma/client';
import { CATALOG_PERIODS, CATALOG_IMPORT_LIMIT } from './course-import';

const SCOPE = 'COURSE_CATALOG_IMPORT';
const localKinds = ['LOCAL_CATALOG','CUSTOM','IMPORTED'];
const unique = (numbers: number[]) => new Set(numbers).size === numbers.length;
const meetingSchema = z.object({
  weekday:z.number().int().min(1).max(7),periods:z.array(z.number().int().min(1).max(14)).min(1).max(14).refine(unique,'節次不得重複'),
  weeks:z.array(z.number().int().min(1).max(18)).min(1).max(18).refine(unique,'週次不得重複'),
  campus:z.string().trim().min(1).max(80),room:z.string().trim().min(1).max(100),
}).strict();
const rowSchema = z.discriminatedUnion('operation',[
  z.object({operation:z.literal('archive'),code:z.string().trim().min(1).max(60),version:z.number().int().positive()}).strict(),
  z.object({operation:z.literal('upsert'),code:z.string().trim().min(1).max(60),version:z.number().int().positive().optional(),name:z.string().trim().min(1).max(150),departmentId:z.string().trim().min(1).max(100),credits:z.number().min(0).max(30),grade:z.number().int().min(1).max(7).default(1),className:z.string().trim().min(1).max(80).default('本站班別'),required:z.boolean().default(false),teachers:z.string().trim().max(200).default(''),description:z.string().max(3000).default(''),scheduleStatus:z.enum(['scheduled','unassigned']).default('scheduled'),meetings:z.array(meetingSchema).max(20)}).strict(),
]);
type Row = z.infer<typeof rowSchema>;
export type CatalogRowResult = {row:number;code:string;operation:'create'|'update'|'skip'|'archive'|'invalid';name:string;errors:string[]};
type VersionBinding = {id:string;version:number}|null;
type Receipt = {schemaVersion:1;catalogBaseVersion:string;actorId:string;termId:string;termUpdatedAt:string;inputHash:string;previewToken:string;rows:Row[];readVersions:Record<string,VersionBinding>;results:CatalogRowResult[];valid:boolean;createdAt:string;counts:{created:number;updated:number;skipped:number;archived:number};catalogVersion?:string};
const stable = (value:unknown):string => JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const hash = (value:unknown) => createHash('sha256').update(stable(value)).digest('hex');
const fail = (message:string,code='CATALOG_CONFLICT') => new AppError(409,code,message);
function receiptValue(summary:string):Receipt { try {const r=JSON.parse(summary) as Receipt;if(r.schemaVersion!==1||!r.previewToken)throw Error();return r;}catch{throw fail('匯入紀錄格式無法驗證，請建立新的預覽。');} }
const summaryView = (id:string,status:string,receipt:Receipt) => ({id,status,termId:receipt.termId,previewToken:receipt.previewToken,results:receipt.results,valid:receipt.valid,counts:receipt.counts,catalogVersion:receipt.catalogVersion,createdAt:receipt.createdAt});
function meetingValues(row:Extract<Row,{operation:'upsert'}>) {
  return row.meetings.map(m=>{const periods=[...m.periods].sort((a,b)=>a-b).map(period=>({startMinute:CATALOG_PERIODS[period-1][0],endMinute:CATALOG_PERIODS[period-1][1]}));return {weekday:m.weekday,startMinute:Math.min(...periods.map(p=>p.startMinute)),endMinute:Math.max(...periods.map(p=>p.endMinute)),campus:m.campus,room:m.room,weeksJson:JSON.stringify([...m.weeks].sort((a,b)=>a-b)),periodsJson:JSON.stringify(periods)};});
}
function courseFields(row:Extract<Row,{operation:'upsert'}>) {return {name:row.name,departmentId:row.departmentId,credits:row.credits,grade:row.grade,className:row.className,required:row.required,sourceTeachers:row.teachers,description:row.description,active:true,scheduleVerified:row.scheduleStatus==='scheduled'&&row.meetings.length>0,sourceWeeks:row.scheduleStatus==='scheduled'?'本站設定週次':'未排定時間',language:'本站設定；請向開課單位確認',prerequisiteText:'本站規劃資料，非校方即時選課資格。'};}
function equalCourse(old:Prisma.CourseGetPayload<{include:{meetings:true}}>,row:Extract<Row,{operation:'upsert'}>) {
  const fields=courseFields(row);
  return Object.entries(fields).every(([k,v])=>old[k as keyof typeof old]===v)&&stable(old.meetings.map(({weekday,startMinute,endMinute,campus,room,weeksJson,periodsJson})=>({weekday,startMinute,endMinute,campus,room,weeksJson,periodsJson})).sort((a,b)=>stable(a).localeCompare(stable(b))))===stable(meetingValues(row).sort((a,b)=>stable(a).localeCompare(stable(b))));
}
export const catalogVersion=readCatalogVersion;

export async function previewCatalog(actor:Actor,input:unknown) {
  requireRole(actor,['ADMIN']);
  const data=z.object({termId:z.string().min(1).max(100),requestKey:z.string().uuid(),rows:z.array(z.unknown()).min(1).max(CATALOG_IMPORT_LIMIT)}).strict().parse(input);
  const inputHash=hash({termId:data.termId,rows:data.rows});
  return db.$transaction(async tx=>{
    const previous=await tx.syncJob.findUnique({where:{userId_requestKey:{userId:actor.id,requestKey:data.requestKey}}});
    if(previous){if(previous.scope!==SCOPE)throw fail('此重送識別碼已用於其他工作。','JOB_SCOPE_CONFLICT');const receipt=receiptValue(previous.summary);if(receipt.inputHash!==inputHash)throw fail('同一識別碼的內容已改變，請重新建立預覽。');return summaryView(previous.id,previous.status,receipt);}
    const term=await tx.term.findUnique({where:{id:data.termId}});if(!term||!term.active)throw new AppError(422,'INVALID_TERM','請選擇明確且啟用中的學期，不會自動改用其他學期。');
    const rows:Row[]=[],results:CatalogRowResult[]=[],readVersions:Record<string,VersionBinding>={};const seen=new Set<string>();
    for(let index=0;index<data.rows.length;index++){
      const parsed=rowSchema.safeParse(data.rows[index]);
      if(!parsed.success){results.push({row:index+1,code:'',operation:'invalid',name:'',errors:parsed.error.issues.map(e=>`${e.path.join('.')}: ${e.message}`)});continue;}
      const row=parsed.data;rows.push(row);const errors:string[]=[];if(seen.has(row.code))errors.push('同一批次課號重複；多個上課時段請放在同一課程的meetings陣列。');seen.add(row.code);
      const old=await tx.course.findUnique({where:{termId_code:{termId:data.termId,code:row.code}},include:{meetings:true}});
      readVersions[row.code]=old?{id:old.id,version:old.version}:null;
      if(old&&(!localKinds.includes(old.sourceKind)||old.sourceSnapshotId))errors.push('公開來源課程不得由本地維護覆寫，請另用新課號。');
      if(old&&row.version!==old.version)errors.push('現有課程需要目前version，或資料已更新。');
      if(!old&&(row.operation==='archive'||row.version!==undefined))errors.push('找不到要維護的課程。');
      if(row.operation==='upsert'){
        if(!await tx.department.findUnique({where:{id:row.departmentId}}))errors.push('找不到指定系所，不會自動建立猜測的系所。');
        if(row.scheduleStatus==='scheduled'&&!row.meetings.length)errors.push('已排課課程至少需要一個上課時段。');
        if(row.scheduleStatus==='unassigned'&&row.meetings.length)errors.push('未排課課程不可同時提供上課時段。');
        for(let a=0;a<row.meetings.length;a++)for(let b=a+1;b<row.meetings.length;b++){const one=row.meetings[a],two=row.meetings[b];if(one.weekday===two.weekday&&one.weeks.some(w=>two.weeks.includes(w))&&one.periods.some(p=>two.periods.includes(p)))errors.push('同一課程的上課週次與節次重疊。');}
      }
      const operation=errors.length?'invalid':row.operation==='archive'?(old?.active?'archive':'skip'):old?(equalCourse(old,row)?'skip':'update'):'create';
      results.push({row:index+1,code:row.code,name:row.operation==='upsert'?row.name:old?.name??row.code,operation,errors});
    }
    const valid=results.every(row=>!row.errors.length),counts={created:results.filter(r=>r.operation==='create').length,updated:results.filter(r=>r.operation==='update').length,skipped:results.filter(r=>r.operation==='skip').length,archived:results.filter(r=>r.operation==='archive').length};
    const catalogBaseVersion=await readCatalogVersion(tx);const createdAt=new Date().toISOString();const previewToken=hash({catalogBaseVersion,actorId:actor.id,requestKey:data.requestKey,termId:data.termId,termUpdatedAt:term.updatedAt.toISOString(),inputHash,readVersions});
    const receipt:Receipt={schemaVersion:1,catalogBaseVersion,actorId:actor.id,termId:data.termId,termUpdatedAt:term.updatedAt.toISOString(),inputHash,previewToken,rows,readVersions,results,valid,counts,createdAt};
    const job=await tx.syncJob.create({data:{userId:actor.id,requestKey:data.requestKey,scope:SCOPE,status:valid?'preview':'invalid',summary:JSON.stringify(receipt)}});
    await tx.auditLog.create({data:{actorId:actor.id,action:'CATALOG_PREVIEWED',targetId:job.id}});
    return summaryView(job.id,job.status,receipt);
  });
}

export async function confirmCatalog(actor:Actor,input:unknown) {
  requireRole(actor,['ADMIN']);const data=z.object({jobId:z.string().min(1).max(100),previewToken:z.string().regex(/^[a-f0-9]{64}$/)}).strict().parse(input);
  return db.$transaction(async tx=>{
    const job=await tx.syncJob.findFirst({where:{id:data.jobId,userId:actor.id,scope:SCOPE}});if(!job)throw new AppError(404,'NOT_FOUND','找不到你的匯入預覽。');
    const receipt=receiptValue(job.summary);if(receipt.actorId!==actor.id||receipt.previewToken!==data.previewToken)throw fail('預覽版本不符，未發布任何課程。');
    if(job.status==='success')return summaryView(job.id,job.status,receipt);
    if(!receipt.valid||job.status!=='preview')throw new AppError(422,'INVALID_PREVIEW','預覽有錯誤，請修正後重新預覽。');
    if(Date.now()-Date.parse(receipt.createdAt)>30*60000)throw fail('預覽已超過30分鐘，請重新比對最新資料。','PREVIEW_EXPIRED');
    if(receipt.catalogBaseVersion!==await readCatalogVersion(tx))throw fail('課程目錄已發布新版本，請重新預覽，整批未變更。','STALE_CATALOG');
    const term=await tx.term.findUnique({where:{id:receipt.termId}});if(!term?.active||term.updatedAt.toISOString()!==receipt.termUpdatedAt)throw fail('學期資料已改變，請重新預覽。');
    for(const [code,binding] of Object.entries(receipt.readVersions)){const current=await tx.course.findUnique({where:{termId_code:{termId:receipt.termId,code}}});if(binding?current?.id!==binding.id||current.version!==binding.version:current!==null)throw fail(`課號${code}已更新，整批未發布，請重新預覽。`,'STALE_PREVIEW');}
    if(!(await tx.syncJob.updateMany({where:{id:job.id,status:'preview',summary:job.summary},data:{status:'publishing'}})).count)throw fail('此批次正在由另一個操作處理。');
    for(let index=0;index<receipt.rows.length;index++){
      const row=receipt.rows[index],result=receipt.results[index];if(result.operation==='skip')continue;
      const old=receipt.readVersions[row.code];
      if(row.operation==='archive'){
        const changed=await tx.course.updateMany({where:{id:old!.id,version:old!.version,sourceKind:{in:localKinds}},data:{active:false,version:{increment:1}}});if(changed.count!==1)throw fail('課程已被更新，請重新預覽。');
      }else{
        if(!await tx.department.findUnique({where:{id:row.departmentId}}))throw fail('系所資料已改變，請重新預覽。');
        const id=old?.id??`local-${randomUUID()}`;
        if(old){const changed=await tx.course.updateMany({where:{id,version:old.version,sourceKind:{in:localKinds},sourceSnapshotId:null},data:{...courseFields(row),version:{increment:1}}});if(changed.count!==1)throw fail('課程已被更新，請重新預覽。');await tx.courseMeeting.deleteMany({where:{courseId:id}});}
        else await tx.course.create({data:{id,termId:receipt.termId,code:row.code,subjectCode:row.code,...courseFields(row),sourceKind:'LOCAL_CATALOG',sourceUrl:'',adminNote:'管理員發布之本站課程資料；非校方公開來源快照。'}});
        const meetings=meetingValues(row);if(meetings.length)await tx.courseMeeting.createMany({data:meetings.map(m=>({id:randomUUID(),courseId:id,...m}))});
      }
    }
    const version=randomUUID();await tx.auditLog.create({data:{id:version,actorId:actor.id,action:'CATALOG_PUBLISHED',targetId:job.id}});
    receipt.catalogVersion=await readCatalogVersion(tx);
    await tx.syncJob.update({where:{id:job.id},data:{status:'success',summary:JSON.stringify(receipt),finishedAt:new Date()}});
    return summaryView(job.id,'success',receipt);
  });
}

export async function catalogAdminData(actor:Actor,termId?:string) {
  requireRole(actor,['ADMIN']);const [terms,departments,courses,jobs,version]=await Promise.all([
    db.term.findMany({select:{id:true,name:true,active:true},orderBy:{startAt:'desc'}}),db.department.findMany({select:{id:true,name:true},orderBy:{name:'asc'}}),
    db.course.findMany({where:{...(termId?{termId}:{}),sourceKind:{in:localKinds}},include:{meetings:true},orderBy:{code:'asc'},take:200}),
    db.syncJob.findMany({where:{userId:actor.id,scope:SCOPE},orderBy:{createdAt:'desc'},take:20}),catalogVersion(),
  ]);
  return {terms,departments,courses,catalogVersion:version,receipts:jobs.map(job=>summaryView(job.id,job.status,receiptValue(job.summary)))};
}
