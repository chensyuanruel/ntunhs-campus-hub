import {db} from './db';
import {AppError,requireRole,type Actor} from './security';
import {planInclude,planAssessment} from './plans';
import {courseInclude} from './catalog';
export async function addToCurrentPlan(actor:Actor,courseId:string){requireRole(actor,['STUDENT']);return db.$transaction(async tx=>{
 const course=await tx.course.findUnique({where:{id:courseId},include:courseInclude});if(!course?.active||!course.scheduleVerified)throw new AppError(422,'COURSE_UNAVAILABLE','課程尚未確認授課時段或已下架。');
 let plan=await tx.plan.findFirst({where:{userId:actor.id,termId:course.termId,current:true},include:planInclude});
 if(plan?.archivedReason){await tx.plan.update({where:{id:plan.id},data:{current:false}});plan=null;}
 if(!plan)plan=await tx.plan.create({data:{userId:actor.id,termId:course.termId,name:`${course.term.name}試排`,current:true},include:planInclude});
 if(plan.items.some(i=>i.courseId===courseId))return {...plan,assessment:await planAssessment(plan,tx)};
 const proposed={...plan,items:[...plan.items,{id:'new',planId:plan.id,courseId,sourceVersion:course.version,createdAt:new Date(),updatedAt:new Date(),course}]};
 const assessment=await planAssessment(proposed,tx);if(assessment.errors.length)throw new AppError(422,'INVALID_PLAN',assessment.errors.join(' '));
 const changed=await tx.plan.updateMany({where:{id:plan.id,version:plan.version,userId:actor.id},data:{version:{increment:1},status:'draft'}});if(!changed.count)throw new AppError(409,'VERSION_CONFLICT','課表剛被更新，請重試。');
 await tx.planItem.create({data:{planId:plan.id,courseId,sourceVersion:course.version}});await tx.auditLog.create({data:{actorId:actor.id,action:'CURRENT_PLAN_COURSE_ADDED',targetId:plan.id}});
 return {...await tx.plan.findUniqueOrThrow({where:{id:plan.id},include:planInclude}),assessment};
});}
