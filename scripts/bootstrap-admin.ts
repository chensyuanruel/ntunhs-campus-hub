import 'dotenv/config';
import {randomUUID} from 'node:crypto';
import {hash} from 'bcryptjs';
import {z} from 'zod';
import {db} from '../src/lib/db';
async function main(){if(process.env.APP_ENV!=='private'||process.env.DEMO_AUTH!=='false')throw new Error('需使用私人部署設定。');let raw='';for await(const chunk of process.stdin){raw+=chunk.toString();if(Buffer.byteLength(raw)>4096)throw new Error('輸入過長');}const d=z.object({username:z.string().regex(/^[a-z0-9-]{3,40}$/),displayName:z.string().trim().min(1).max(40),password:z.string().min(12).max(72).refine(v=>Buffer.byteLength(v)<=72)}).strict().parse(JSON.parse(raw));const passwordHash=await hash(d.password,12);await db.$transaction(async tx=>{if(await tx.user.count({where:{role:'ADMIN',active:true,isDemo:false}}))throw new Error('已有獨立管理員，不能重複初始化。');const user=await tx.user.create({data:{id:randomUUID(),username:d.username,displayName:d.displayName,passwordHash,role:'ADMIN',isDemo:false}});await tx.userPreference.create({data:{userId:user.id}});await tx.auditLog.create({data:{actorId:user.id,action:'PRIVATE_ADMIN_BOOTSTRAPPED',targetId:user.id}});});console.log('獨立本站管理員已建立。請透過HTTPS使用本站密碼登入。');}
main().catch(()=>{console.error('管理員初始化未完成：請確認輸入格式、私人環境設定，以及是否已有獨立管理員。不會覆寫既有帳號。');process.exitCode=1;}).finally(()=>db.$disconnect());
