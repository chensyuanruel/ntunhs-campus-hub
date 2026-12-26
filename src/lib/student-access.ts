import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from './db';
import { AppError, hashToken, type Actor } from './security';
import { audit } from './action-support';

const username = z.string().regex(/^[a-z0-9-]{3,40}$/);
const command = z.discriminatedUnion('action', [
  z.object({action:z.literal('create'), username, displayName:z.string().trim().min(1).max(60)}).strict(),
  z.object({action:z.literal('disable'), username, displayName:z.string().trim().min(1).max(60)}).strict(),
]);

export async function studentAccess(actor:Actor, input:unknown) {
  const forbidden = () => new AppError(403,'FORBIDDEN','此操作僅開放課程管理員。');
  if (actor.role !== 'ADMIN' || actor.adminScope !== 'COURSE') throw forbidden();
  const d = command.parse(input);
  return db.$transaction(async tx => {
    const current = await tx.user.findFirst({where:{
      id:actor.id, role:'ADMIN', adminScope:'COURSE', version:actor.version,
      active:true, passwordResetRequired:false, isDemo:false,
    },select:{id:true}});
    if (!current) throw forbidden();
    if (d.action === 'disable') {
      const student = await tx.user.findFirst({
        where:{username:d.username,displayName:d.displayName,role:'STUDENT',isDemo:false,active:true},
        select:{id:true,version:true},
      });
      if (!student) throw new AppError(409,'NOT_AVAILABLE','請核對啟用中的學生帳號及姓名。');
      const changed = await tx.user.updateMany({
        where:{...student, role:'STUDENT',isDemo:false,active:true},
        data:{active:false,version:{increment:1}},
      });
      if (!changed.count) throw new AppError(409,'CHANGED','資料已更新，請重新確認。');
      await tx.session.deleteMany({where:{userId:student.id}});
      await tx.passwordReset.updateMany({where:{userId:student.id,usedAt:null},data:{usedAt:new Date()}});
      await audit(tx,actor,'STUDENT_DISABLED',student.id);
      return {action:d.action};
    }
    if (await tx.user.findUnique({where:{username:d.username},select:{id:true}}))
      throw new AppError(409,'UNAVAILABLE','此帳號名稱無法使用。');
    const id = randomUUID();
    await tx.user.create({data:{id,username:d.username,displayName:d.displayName,
      role:'STUDENT',isDemo:false,active:true,passwordResetRequired:true}});
    await tx.userPreference.create({data:{userId:id}});
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now()+15*60000);
    await tx.passwordReset.create({data:{userId:id,requestedBy:actor.id,requestKey:randomUUID(),
      tokenHash:hashToken(token),expiresAt}});
    await audit(tx,actor,'STUDENT_CREATED',id);
    return {action:d.action,token,expiresAt};
  });
}
