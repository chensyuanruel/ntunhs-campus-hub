import { test,after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { db,createDb } from "../src/lib/db";
import { actorForToken,AppError,assignedCourse,createSession,demoAllowed,demoLogin,hashToken,logout,ownProfile,passwordLogin,rateLimit,requireRole,updateProfile } from "../src/lib/security";
async function rejectsStatus(fn:()=>unknown,status:number){await assert.rejects(async()=>fn(),e=>e instanceof AppError&&e.status===status);}
after(()=>db.$disconnect());
test("DEMO_AUTH requires explicit local development; production always denies",()=>{
 assert.equal(demoAllowed({NODE_ENV:"development",APP_ENV:"local",DEMO_AUTH:"true"}),true);
 for(const env of [{NODE_ENV:"production",APP_ENV:"local",DEMO_AUTH:"true"},{NODE_ENV:"development",APP_ENV:"private",DEMO_AUTH:"true"},{NODE_ENV:"development",APP_ENV:"local",DEMO_AUTH:"false"}])assert.equal(demoAllowed(env),false);
});
test("five demo identities have server roles and distinct private records",async()=>{
 for(const id of ["student-a","student-b","teacher-a","teacher-b","admin"]){const user=await demoLogin(id);const s=await createSession(user.id);const actor=await actorForToken(s.token);assert.equal(actor.id,id);const p=await ownProfile(actor,id);assert.equal(typeof p.privateNote,"string");assert.equal(p.id,id);await logout(s.token);}
});
test("missing, malformed, unknown and expired sessions are denied",async()=>{
 await rejectsStatus(()=>actorForToken(),401);await rejectsStatus(()=>actorForToken("forged"),401);await rejectsStatus(()=>actorForToken("0".repeat(64)),401);
 const session=await createSession("student-a");await db.session.update({where:{tokenHash:hashToken(session.token)},data:{expiresAt:new Date(0)}});await rejectsStatus(()=>actorForToken(session.token),401);
});
test("token stored only as hash; logout and rotation invalidate old tokens",async()=>{
 const s=await createSession("student-a");assert.notEqual((await db.session.findUniqueOrThrow({where:{tokenHash:hashToken(s.token)}})).tokenHash,s.token);
 const next=await createSession("student-a",s.token);await rejectsStatus(()=>actorForToken(s.token),401);await logout(next.token);await rejectsStatus(()=>actorForToken(next.token),401);
});
test("student B cannot read or update student A even by replacing ID",async()=>{
 const b=await demoLogin("student-b");await rejectsStatus(()=>ownProfile(b,"student-a"),403);await rejectsStatus(()=>updateProfile(b,"student-a",{displayName:"overwritten",privateNote:"bad",version:1}),403);
});
test("profile persists, validates input, rejects role injection and stale version",async()=>{
 const a=await demoLogin("student-a");const original=await ownProfile(a,a.id);
 const next=await updateProfile(a,a.id,{displayName:"學生 A 測試",privateNote:"persistent test note",version:original.version});
 assert.equal((await ownProfile(a,a.id)).privateNote,"persistent test note");
 const reopened=createDb(process.env.DATABASE_URL!);try{assert.equal((await reopened.user.findUniqueOrThrow({where:{id:a.id}})).privateNote,"persistent test note");}finally{await reopened.$disconnect();}
 await rejectsStatus(()=>updateProfile(a,a.id,{displayName:"stale",privateNote:"stale",version:original.version}),409);
 await assert.rejects(()=>updateProfile(a,a.id,{displayName:"student",privateNote:"x",role:"ADMIN",version:next.version}));
 await assert.rejects(()=>updateProfile(a,a.id,{displayName:"",privateNote:"x",version:next.version}));
 await updateProfile(a,a.id,{displayName:original.displayName,privateNote:original.privateNote,version:next.version});
});
test("teacher B cannot read teacher A course; student cannot query teaching scope",async()=>{
 const a=await demoLogin("teacher-a"),b=await demoLogin("teacher-b");assert.equal((await assignedCourse(a,"ntunhs-1151-111200002011A0")).id,"ntunhs-1151-111200002011A0");await rejectsStatus(()=>assignedCourse(b,"ntunhs-1151-111200002011A0"),403);await rejectsStatus(()=>assignedCourse(awaitActor(),"ntunhs-1151-111200002011A0"),403);
 function awaitActor(){return {id:"student-a",username:"student-a",displayName:"A",role:"STUDENT" as const,version:1};}
});
test("role and active state rechecked from database on existing session",async()=>{
 const session=await createSession("teacher-a");
 try{await db.user.update({where:{id:"teacher-a"},data:{role:"STUDENT"}});assert.equal((await actorForToken(session.token)).role,"STUDENT");assert.throws(()=>requireRole({id:"teacher-a",username:"teacher-a",displayName:"A",role:"STUDENT",version:1},["ADMIN"]));await db.user.update({where:{id:"teacher-a"},data:{active:false}});await rejectsStatus(()=>actorForToken(session.token),401);}finally{await db.user.update({where:{id:"teacher-a"},data:{role:"TEACHER",active:true}});await logout(session.token);}
});
test("demo sessions and demo login fail closed if mode is disabled",async()=>{
 const s=await createSession("student-a");const previous=process.env.DEMO_AUTH;
 try{process.env.DEMO_AUTH="false";await rejectsStatus(()=>demoLogin("admin"),403);await rejectsStatus(()=>actorForToken(s.token),401);}finally{process.env.DEMO_AUTH=previous;await logout(s.token);}
});
test("independent accounts use bcrypt, wrong passwords and demo accounts denied",async()=>{
 const id=randomUUID(),username=`test-${id}`;await db.user.create({data:{id,username,displayName:"獨立測試帳號",role:"STUDENT",passwordHash:await hash("LocalTestPassword12!",12)}});
 try{assert.equal((await passwordLogin(username,"LocalTestPassword12!")).id,id);await rejectsStatus(()=>passwordLogin(username,"incorrect"),401);await rejectsStatus(()=>passwordLogin("student-a","LocalTestPassword12!"),401);}finally{await db.user.delete({where:{id}});}
});
test("database uniqueness and foreign keys reject invalid relations",async()=>{
 await assert.rejects(()=>db.enrollment.create({data:{id:randomUUID(),userId:"student-a",courseId:"ntunhs-1151-111200002011A0"}}));await assert.rejects(()=>db.teachingAssignment.create({data:{id:randomUUID(),teacherId:"nonexistent",courseId:"ntunhs-1151-111200002011A0"}}));
});
test("persistent rate limiter denies excess requests",async()=>{const key=`test-${randomUUID()}`;await rateLimit(key,1);await rejectsStatus(()=>rateLimit(key,1),429);});

test("production rejects demo login and previously created demo session",async()=>{
 const session=await createSession("student-a");const previous=process.env.NODE_ENV;
 try{(process.env as Record<string,string | undefined>).NODE_ENV="production";await rejectsStatus(()=>demoLogin("admin"),403);await rejectsStatus(()=>actorForToken(session.token),401);}finally{(process.env as Record<string,string | undefined>).NODE_ENV=previous;await logout(session.token);}
});
