import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {hash} from 'bcryptjs';
import {db} from '../src/lib/db';
async function main(){
 if(process.env.DATABASE_URL!=='file:./prisma/p1-test.db')throw new Error('正式模式僅可使用隔離資料庫');
 const id=randomUUID(),username=`prod-test-${id}`,origin='http://127.0.0.1:3102';
 const headers={Origin:origin,'Content-Type':'application/json'};let child:ReturnType<typeof spawn>|undefined;let assignmentId='';
 async function stop(){if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise<void>(resolve=>child!.once('exit',()=>resolve()));}}
 async function start(){child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3102'],{env:{...process.env,NODE_ENV:'production',APP_ENV:'local',DEMO_AUTH:'true',APP_ORIGIN:origin},stdio:'ignore'});for(let n=0;n<80;n++){if(child.exitCode!==null)throw new Error('正式模式服務無法啟動');try{if((await fetch(`${origin}/login`)).ok)return;}catch{}await delay(150);}throw new Error('正式模式啟動逾時');}
 try{
  await db.user.create({data:{id,username,displayName:'獨立持久化測試',role:'STUDENT',isDemo:false,passwordHash:await hash('PublicFixture-Password12!',12)}});await start();
  const version=await(await fetch(`${origin}/api/version`)).json();assert.equal(version.mode,'production');if(process.env.APP_VERSION)assert.equal(version.sourceSha,process.env.APP_VERSION);
  assert.equal((await fetch(`${origin}/api/auth/demo`,{method:'POST',headers,body:JSON.stringify({accountId:'admin'})})).status,403);
  const logged=await fetch(`${origin}/api/auth/login`,{method:'POST',headers,body:JSON.stringify({username,password:'PublicFixture-Password12!'})});assert.equal(logged.status,200);const setCookie=logged.headers.get('set-cookie')!;for(const flag of['Secure','HttpOnly','SameSite=strict'])assert.ok(setCookie.includes(flag));const cookie=setCookie.split(';')[0],auth={...headers,Cookie:cookie};
  const post=async(path:string,data:unknown)=>{const r=await fetch(`${origin}${path}`,{method:'POST',headers:auth,body:JSON.stringify(data)});assert.ok(r.ok,`正式持久化寫入失敗：${path}`);return r.json();};
  assert.equal((await(await fetch(`${origin}/api/auth/me`,{headers:auth})).json()).user.id,id);assert.equal((await fetch(`${origin}/api/admin/users`,{headers:auth})).status,403);
  const plan=(await post('/api/plans',{name:'重啟持久化方案',termId:'ntunhs-1151',requestKey:randomUUID()})).plan;
  const course=await db.course.findFirstOrThrow({where:{active:true,scheduleVerified:true},orderBy:{code:'asc'}});await post('/api/current-plan',{courseId:course.id});const assignment=await db.assignment.create({data:{courseId:course.id,title:'重啟驗證作業',instructions:'僅隔離測試',dueAt:new Date(Date.now()+86400000)}});assignmentId=assignment.id;
  await post('/api/workspace/enroll',{courseId:course.id});const submission=(await post('/api/workspace/submit-assignment',{assignmentId,text:'重啟後仍保留的本站文字',url:'',requestKey:randomUUID()})).result;
  const leave=(await post('/api/workspace/leave-save',{type:'事假（本站測試）',startAt:'2026-11-02T08:00:00+08:00',endAt:'2026-11-02T09:00:00+08:00',reason:'重啟後仍保留的本站草稿',proofNote:'',requestKey:randomUUID()})).result;
  await stop();await start();
  const plans=await(await fetch(`${origin}/api/plans`,{headers:auth})).json();assert.ok(plans.plans.some((p:{id:string})=>p.id===plan.id));assert.ok(plans.plans.some((p:{current:boolean;items:{courseId:string}[]})=>p.current&&p.items.some(i=>i.courseId===course.id)));const leaves=await(await fetch(`${origin}/api/workspace?view=leave`,{headers:auth})).json();assert.ok(leaves.requests.some((l:{id:string})=>l.id===leave.id));const learning=await(await fetch(`${origin}/api/workspace?view=learning`,{headers:auth})).json();assert.ok(JSON.stringify(learning).includes(submission.id));
  assert.equal((await fetch(`${origin}/api/auth/logout`,{method:'POST',headers:auth})).status,200);assert.equal((await fetch(`${origin}/api/auth/me`,{headers:auth})).status,401);
  console.log('正式模式通過：示範登入拒絕、獨立密碼、Secure Cookie、越權拒絕、登出撤銷；實際重啟後方案／假單／作業保留。');
 }finally{await stop();await db.grade.deleteMany({where:{submission:{userId:id}}});await db.submission.deleteMany({where:{userId:id}});if(assignmentId)await db.assignment.deleteMany({where:{id:assignmentId}});await db.leaveRequest.deleteMany({where:{userId:id}});await db.plan.deleteMany({where:{userId:id}});await db.enrollment.deleteMany({where:{userId:id}});await db.user.deleteMany({where:{id}});await db.$disconnect();}
}
main().catch(()=>{console.error('正式模式驗證失敗；不輸出帳密、私人正文或Session。');process.exitCode=1;});
