import {randomBytes} from 'node:crypto';
import {hash} from 'bcryptjs';
import {z} from 'zod';
import {db} from './db';
import {AppError,hashToken,requireRole,requireSystemAdminNow,type Actor} from './security';
export async function issuePasswordReset(actor:Actor,input:unknown){
 requireRole(actor,['ADMIN']);
 const d=z.object({userId:z.string().min(1),version:z.number().int().positive(),requestKey:z.string().uuid()}).strict().parse(input);
 if(d.userId===actor.id)throw new AppError(422,'SELF_RESET','自己的密碼請由個人帳號變更，避免管理員把自己鎖定。');
 const token=randomBytes(32).toString('hex'),expiresAt=new Date(Date.now()+15*60000);
 return db.$transaction(async tx=>{
  await requireSystemAdminNow(actor,tx);
  const prior=await tx.passwordReset.findUnique({where:{requestedBy_requestKey:{requestedBy:actor.id,requestKey:d.requestKey}}});
  if(prior){if(prior.userId!==d.userId)throw new AppError(409,'REQUEST_CONFLICT','重送內容不同。');return {issued:true,secretUnavailable:true,expiresAt:prior.expiresAt};}
  const user=await tx.user.findUnique({where:{id:d.userId}});
  if(!user?.active||user.isDemo)throw new AppError(422,'RESET_UNAVAILABLE','只能重設啟用中的獨立帳號；示範身分不使用密碼。');
  const changed=await tx.user.updateMany({where:{id:user.id,version:d.version,active:true},data:{passwordResetRequired:true,version:{increment:1}}});
  if(changed.count!==1)throw new AppError(409,'VERSION_CONFLICT','帳號已更新，請重新載入後操作。');
  await tx.passwordReset.updateMany({where:{userId:user.id,usedAt:null},data:{usedAt:new Date()}});
  await tx.passwordReset.create({data:{userId:user.id,requestedBy:actor.id,requestKey:d.requestKey,tokenHash:hashToken(token),expiresAt}});
  await tx.session.deleteMany({where:{userId:user.id}});
  await tx.auditLog.create({data:{actorId:actor.id,action:'PASSWORD_RESET_ISSUED',targetId:user.id}});
  return {issued:true,token,username:user.username,expiresAt,secretUnavailable:false};
 });
}
export async function consumePasswordReset(input:unknown){
 const d=z.object({username:z.string().trim().min(1).max(60),token:z.string().regex(/^[a-f0-9]{64}$/),newPassword:z.string().min(12).max(72).refine(v=>Buffer.byteLength(v)<=72)}).strict().parse(input);
 const tokenHash=hashToken(d.token);
 const initial=await db.passwordReset.findUnique({where:{tokenHash},include:{user:true}});
 const invalid=()=>new AppError(422,'INVALID_RESET','重設資料不正確、已使用或已過期；請向管理員取得新的重設碼。');
 if(!initial||initial.usedAt||initial.expiresAt<=new Date()||initial.user.username!==d.username||!initial.user.active||initial.user.isDemo)throw invalid();
 const passwordHash=await hash(d.newPassword,12);
 return db.$transaction(async tx=>{
  const used=await tx.passwordReset.updateMany({where:{id:initial.id,usedAt:null,expiresAt:{gt:new Date()},user:{username:d.username,active:true,passwordResetRequired:true}},data:{usedAt:new Date()}});
  if(used.count!==1)throw invalid();
  await tx.user.update({where:{id:initial.userId},data:{passwordHash,passwordResetRequired:false,version:{increment:1}}});
  await tx.session.deleteMany({where:{userId:initial.userId}});
  await tx.passwordReset.updateMany({where:{userId:initial.userId,usedAt:null},data:{usedAt:new Date()}});
  await tx.auditLog.create({data:{actorId:initial.userId,action:'PASSWORD_RESET_COMPLETED',targetId:initial.userId}});
  return {changed:true};
 });
}
