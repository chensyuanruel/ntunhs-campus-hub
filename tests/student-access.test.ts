import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {db} from '../src/lib/db';
import {accountCreate} from '../src/lib/account-actions';
import {studentAccess} from '../src/lib/student-access';
import {consumePasswordReset,issuePasswordReset} from '../src/lib/password-reset';
import {demoLogin,actorForToken,passwordLogin,createSession,AppError} from '../src/lib/security';

if(!process.env.DATABASE_URL?.includes('p1-test.db'))throw Error('isolated db required');
after(()=>db.$disconnect());
test('課程管理只可建立學生、一次性啟用及停用，撤銷登入且保留原資料',async()=>{
  const admin=await demoLogin('admin');
  const prefix=randomUUID().slice(0,12),password=randomUUID();
  const username=prefix+'-student',displayName='隔離測試';
  const {id}=await accountCreate(admin,{username:prefix,displayName,role:'ADMIN',adminScope:'COURSE',password});
  try {
    const operator=await passwordLogin(prefix,password);
    const create={action:'create',username,displayName};
    const disable={...create,action:'disable'};
    const denied=(fn:()=>Promise<unknown>,status:number)=>assert.rejects(fn,e=>e instanceof AppError&&e.status===status);
    await denied(()=>studentAccess(admin,create),403);
    await assert.rejects(studentAccess(operator,{...create,role:'ADMIN'}));
    await assert.rejects(studentAccess(operator,{...disable,active:true}));
    await denied(()=>studentAccess(operator,{...disable,username:prefix}),409);
    const first=await studentAccess(operator,create);
    assert.ok(first.token);
    await denied(()=>studentAccess(operator,create),409);
    await consumePasswordReset({username,token:first.token,newPassword:password});
    await denied(()=>consumePasswordReset({username,token:first.token,newPassword:password}),422);
    const student=await passwordLogin(username,password);
    assert.equal(student.role,'STUDENT');
    await denied(()=>studentAccess(student,disable),403);
    await denied(()=>issuePasswordReset(operator,{userId:student.id,version:student.version,requestKey:randomUUID()}),403);
    const session=await createSession(student.id);
    await denied(()=>studentAccess(operator,{...disable,displayName:'錯誤姓名'}),409);
    await studentAccess(operator,disable);
    await denied(()=>actorForToken(session.token),401);
    await denied(()=>studentAccess(operator,disable),409);
    assert.equal((await db.user.findUniqueOrThrow({where:{id:student.id}})).active,false);
    await db.user.update({where:{id},data:{active:false}});
    await denied(()=>studentAccess(operator,create),403);
  } finally {
    await db.user.deleteMany({where:{username:{in:[username,prefix]}}});
  }
});
