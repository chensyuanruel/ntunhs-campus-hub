import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {db} from '../src/lib/db';
import {demoLogin,createSession,actorForToken,passwordLogin,requireCourseAdmin,AppError} from '../src/lib/security';
import {accountCreate,userSave} from '../src/lib/account-actions';
import {issuePasswordReset,consumePasswordReset} from '../src/lib/password-reset';
import {catalogAdminData} from '../src/lib/course-management';
import {workspaceData} from '../src/lib/workspace-data';
if(!process.env.DATABASE_URL?.includes('p1-test.db'))throw Error('僅限隔離測試資料庫');
after(()=>db.$disconnect());
const bad=(fn:()=>Promise<unknown>,status:number)=>assert.rejects(fn,e=>e instanceof AppError&&e.status===status);
test('管理分權保留既有管理員；課程管理員無法管理帳號或升權，最後系統管理員受保護',async()=>{
 const admin=await demoLogin('admin'),username='scope-'+randomUUID().slice(0,24),password='Fixture-Account-Password12!';
 const {id}=await accountCreate(admin,{username,displayName:'隔離課程管理員',role:'ADMIN',adminScope:'COURSE',password});
 try{assert.equal(admin.adminScope,'SYSTEM');const user=await passwordLogin(username,password);requireCourseAdmin(user);assert.ok((await catalogAdminData(user)).terms.length);
 await bad(()=>workspaceData('admin',user),403);await bad(()=>accountCreate(user,{username:'invalid-user',displayName:'越權',role:'ADMIN',password}),403);await bad(()=>issuePasswordReset(user,{userId:'student-a',version:1,requestKey:randomUUID()}),403);
 await bad(()=>userSave(user,{id,version:user.version,role:'ADMIN',active:true,adminScope:'SYSTEM'}),403);
 await bad(()=>userSave(admin,{id:admin.id,version:admin.version,role:'ADMIN',active:true,adminScope:'COURSE'}),422);
 const session=await createSession(id);assert.equal((await actorForToken(session.token)).adminScope,'COURSE');await userSave(admin,{id,version:user.version,role:'ADMIN',active:true,adminScope:'SYSTEM'});await bad(()=>actorForToken(session.token),401);
 const stale=await db.user.findUniqueOrThrow({where:{id}});await userSave(admin,{id,version:stale.version,role:'ADMIN',active:true,adminScope:'COURSE'});
 await bad(()=>accountCreate(stale,{username:'stale-'+randomUUID().slice(0,20),displayName:'舊權限不可使用',role:'STUDENT',password}),403);
 await db.user.update({where:{id},data:{adminScope:'SYSTEM',passwordResetRequired:true}});
 await bad(()=>userSave(admin,{id:admin.id,version:admin.version,role:'ADMIN',active:true,adminScope:'COURSE'}),422);
 }finally{await db.user.delete({where:{id}});}
});
test('一次性重設碼雜湊保存、撤銷舊登入、只交付一次、回滾後可重試、成功後不可重用',async()=>{
 const admin=await demoLogin('admin'),username='reset-'+randomUUID().slice(0,24),oldPassword='Old-Fixture-Password12!',newPassword='New-Fixture-Password12!';
 const {id}=await accountCreate(admin,{username,displayName:'隔離重設測試',role:'STUDENT',password:oldPassword});
 try{const user=await passwordLogin(username,oldPassword),session=await createSession(id),requestKey=randomUUID();const issued=await issuePasswordReset(admin,{userId:id,version:user.version,requestKey});assert.ok(issued.token);const token=issued.token!;
 const saved=await db.passwordReset.findFirstOrThrow({where:{userId:id}});assert.notEqual(saved.tokenHash,token);assert.equal(JSON.stringify(saved).includes(token),false);
 await bad(()=>actorForToken(session.token),401);await bad(()=>passwordLogin(username,oldPassword),401);
 const replay=await issuePasswordReset(admin,{userId:id,version:user.version,requestKey});assert.equal(replay.secretUnavailable,true);assert.equal('token'in replay,false);assert.equal(await db.passwordReset.count({where:{userId:id}}),1);
 await bad(()=>consumePasswordReset({username:'wrong-user',token,newPassword}),422);
 await db.$executeRawUnsafe("CREATE TEMP TRIGGER reset_rollback BEFORE UPDATE ON User WHEN NEW.username LIKE 'reset-%' AND NEW.passwordResetRequired=0 BEGIN SELECT RAISE(ABORT,'isolated reset failure'); END");
 try{await assert.rejects(()=>consumePasswordReset({username,token,newPassword}));}finally{await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS reset_rollback');}
 assert.equal((await db.passwordReset.findUniqueOrThrow({where:{id:saved.id}})).usedAt,null);
 await consumePasswordReset({username,token,newPassword});assert.equal((await passwordLogin(username,newPassword)).id,id);await bad(()=>passwordLogin(username,oldPassword),401);await bad(()=>consumePasswordReset({username,token,newPassword}),422);
 const current=await db.user.findUniqueOrThrow({where:{id}});const expired=await issuePasswordReset(admin,{userId:id,version:current.version,requestKey:randomUUID()});await db.passwordReset.updateMany({where:{userId:id,usedAt:null},data:{expiresAt:new Date(Date.now()-1)}});await bad(()=>consumePasswordReset({username,token:expired.token!,newPassword}),422);
 }finally{await db.user.delete({where:{id}});}
});
