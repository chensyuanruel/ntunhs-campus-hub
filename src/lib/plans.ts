import { z } from "zod";
import { db } from "./db";
import { AppError,requireRole,type Actor } from "./security";
import { assessPlan,defaultRules,type PlannerRules } from "./planner-rules";
import { courseInclude } from "./catalog";
import type { Prisma } from "@/generated/prisma/client";
export const planInclude={term:true,items:{orderBy:{createdAt:"asc"},include:{course:{include:courseInclude}}}} satisfies Prisma.PlanInclude;
export type FullPlan=Prisma.PlanGetPayload<{include:typeof planInclude}>;
type DbTx=Prisma.TransactionClient;
export const createPlanSchema=z.object({name:z.string().trim().min(1).max(60),termId:z.string().min(1).max(60),requestKey:z.string().uuid()}).strict();
const base={version:z.number().int().positive()};
export const planActionSchema=z.discriminatedUnion("operation",[
 z.object({...base,operation:z.literal("rename"),name:z.string().trim().min(1).max(60)}).strict(),
 z.object({...base,operation:z.literal("add"),courseId:z.string().min(1).max(80)}).strict(),
 z.object({...base,operation:z.literal("remove"),courseId:z.string().min(1).max(80)}).strict(),
 z.object({...base,operation:z.literal("copy"),name:z.string().trim().min(1).max(60)}).strict(),
 z.object({...base,operation:z.literal("confirm")}).strict(),z.object({...base,operation:z.literal("edit")}).strict(),z.object({...base,operation:z.literal("delete")}).strict(),
]);
export const rulesSchema=z.object({version:z.number().int().positive(),maxCredits:z.number().int().min(1).max(40),conflictMode:z.enum(["block","warn"]),capacityMode:z.enum(["block","warn"]),prerequisiteMode:z.enum(["block","warn"])}).strict();
export async function readRules(client:DbTx=db){const saved=await client.demoSetting.findUnique({where:{id:"planner"}});return saved??{id:"planner",version:1,...defaultRules};}
function toRules(row:Awaited<ReturnType<typeof readRules>>):PlannerRules{return {maxCredits:row.maxCredits,conflictMode:row.conflictMode as "block"|"warn",capacityMode:row.capacityMode as "block"|"warn",prerequisiteMode:row.prerequisiteMode as "block"|"warn"};}
export async function planAssessment(plan:FullPlan,client:DbTx=db){const [saved,passed]=await Promise.all([readRules(client),client.completedCourse.findMany({where:{userId:plan.userId,passed:true,recognized:true},select:{courseId:true}})]);const result=assessPlan(plan.items.map(i=>i.course),plan.termId,toRules(saved),new Set(passed.map(p=>p.courseId)));for(const item of plan.items){if(!item.course.active)result.errors.push(`「${item.course.name}」已於本站隱藏，請移除再確認。`);if(item.sourceVersion!==item.course.version)result.warnings.push(`「${item.course.name}」資料已更新，請查看最新時間與來源後重新確認。`);}return result;}
function mustBeStudent(actor:Actor){requireRole(actor,["STUDENT"]);}
export async function ownedPlan(actor:Actor,id:string,client:DbTx=db){mustBeStudent(actor);const plan=await client.plan.findFirst({where:{id,userId:actor.id},include:planInclude});if(!plan)throw new AppError(404,"NOT_FOUND","找不到你的方案，可能已刪除或不屬於此帳號。");return plan;}
export async function listPlans(actor:Actor){mustBeStudent(actor);const plans=await db.plan.findMany({where:{userId:actor.id},include:planInclude,orderBy:{createdAt:"desc"}});return Promise.all(plans.map(async plan=>({...plan,assessment:await planAssessment(plan)})));}
export async function createPlan(actor:Actor,input:unknown){mustBeStudent(actor);const data=createPlanSchema.parse(input);return db.$transaction(async tx=>{const previous=await tx.plan.findUnique({where:{userId_requestKey:{userId:actor.id,requestKey:data.requestKey}},include:planInclude});if(previous){if(previous.name!==data.name||previous.termId!==data.termId)throw new AppError(409,"REQUEST_CONFLICT","此重送識別碼已用於其他輸入，請重新送出。");return {...previous,assessment:await planAssessment(previous,tx)};}if(await tx.plan.count({where:{userId:actor.id}})>=20)throw new AppError(422,"PLAN_LIMIT","本站最多保留 20 份方案，請先刪除不需要的方案。");if(!await tx.term.findFirst({where:{id:data.termId,active:true}}))throw new AppError(404,"NOT_FOUND","找不到此示範學期。");const plan=await tx.plan.create({data:{...data,userId:actor.id,current:!(await tx.plan.findFirst({where:{userId:actor.id,termId:data.termId,current:true},select:{id:true}}))},include:planInclude});await tx.auditLog.create({data:{actorId:actor.id,action:"PLAN_CREATED",targetId:plan.id}});return {...plan,assessment:await planAssessment(plan,tx)};});}
export async function mutatePlan(actor:Actor,id:string,input:unknown){mustBeStudent(actor);const data=planActionSchema.parse(input);return db.$transaction(async tx=>{
 const plan=await ownedPlan(actor,id,tx);
 if(plan.version!==data.version)throw new AppError(409,"VERSION_CONFLICT","方案已被更新，請重新載入。你的操作尚未儲存。");
 if(data.operation==="delete"){await tx.plan.delete({where:{id}});await tx.auditLog.create({data:{actorId:actor.id,action:"PLAN_DELETED",targetId:id}});return {deleted:true};}
 if(data.operation==="copy"){
  const assessment=await planAssessment(plan,tx);if(assessment.errors.length)throw new AppError(422,"INVALID_PLAN",assessment.errors.join(" "));
  if(await tx.plan.count({where:{userId:actor.id}})>=20)throw new AppError(422,"PLAN_LIMIT","最多保留 20 份方案。");
  const consumed=await tx.plan.updateMany({where:{id,userId:actor.id,version:data.version},data:{version:{increment:1}}});if(!consumed.count)throw new AppError(409,"VERSION_CONFLICT","方案已更新，請重試。");
  const copy=await tx.plan.create({data:{userId:actor.id,termId:plan.termId,name:data.name,items:{create:plan.items.map(i=>({courseId:i.courseId,sourceVersion:i.course.version}))}},include:planInclude});await tx.auditLog.create({data:{actorId:actor.id,action:"PLAN_COPIED",targetId:copy.id}});return {...copy,assessment:await planAssessment(copy,tx)};
 }
 if(["add","remove"].includes(data.operation)&&plan.status!=="draft")throw new AppError(409,"PLAN_CONFIRMED","請先回到編輯模式，再修改課程。");
 if(data.operation==="add"){
  if(plan.archivedReason)throw new AppError(422,"ARCHIVED_PLAN",plan.archivedReason);
  if(plan.items.some(i=>i.courseId===data.courseId))throw new AppError(422,"DUPLICATE_COURSE","此課程已在方案內。");
  const course=await tx.course.findUnique({where:{id:data.courseId},include:courseInclude});if(!course||!course.active||!course.scheduleVerified)throw new AppError(404,"NOT_FOUND","找不到此課程。");
  const candidate={...plan,items:[...plan.items,{id:"candidate",planId:id,courseId:course.id,createdAt:new Date(),updatedAt:new Date(),sourceVersion:course.version,course}]};
  const assessment=await planAssessment(candidate,tx);if(assessment.errors.length)throw new AppError(422,"INVALID_PLAN",assessment.errors.join(" "));
  await tx.planItem.create({data:{planId:id,courseId:course.id,sourceVersion:course.version}});
 }
 if(data.operation==="remove"){const deleted=await tx.planItem.deleteMany({where:{planId:id,courseId:data.courseId}});if(!deleted.count)throw new AppError(404,"NOT_FOUND","此課程不在方案內。");}
 if(data.operation==="confirm"){
  if(!plan.items.length)throw new AppError(422,"EMPTY_PLAN","請至少加入一門模擬課程再確認。");
  const assessment=await planAssessment(plan,tx);if(assessment.errors.length)throw new AppError(422,"INVALID_PLAN",assessment.errors.join(" "));for(const item of plan.items)await tx.planItem.update({where:{id:item.id},data:{sourceVersion:item.course.version}});
 }
 const result=await tx.plan.updateMany({where:{id,userId:actor.id,version:data.version},data:{version:{increment:1},...(data.operation==="rename"?{name:data.name}:{}),...(data.operation==="confirm"?{status:"confirmed" as const}:data.operation==="edit"?{status:"draft" as const}:{})}});
 if(result.count!==1)throw new AppError(409,"VERSION_CONFLICT","方案已變更，請重試。");
 const updated=await ownedPlan(actor,id,tx);await tx.auditLog.create({data:{actorId:actor.id,action:`PLAN_${data.operation.toUpperCase()}`,targetId:id}});return {...updated,assessment:await planAssessment(updated,tx)};
 });}
export async function saveRules(actor:Actor,input:unknown){requireRole(actor,["ADMIN"]);const data=rulesSchema.parse(input);return db.$transaction(async tx=>{const result=await tx.demoSetting.updateMany({where:{id:"planner",version:data.version},data:{...data,version:{increment:1}}});if(!result.count)throw new AppError(409,"VERSION_CONFLICT","設定已更新，請重新載入。");await tx.auditLog.create({data:{actorId:actor.id,action:"PLANNER_RULES_UPDATED",targetId:"planner"}});return tx.demoSetting.findUniqueOrThrow({where:{id:"planner"}});});}
