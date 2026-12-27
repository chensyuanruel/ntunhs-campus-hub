import {Suspense} from 'react';
import {Workspace,LoadingPanel} from '@/components/workspace';
import {pageActor} from '@/lib/page-auth';

import {db} from '@/lib/db';
import {AccountManagement} from '@/components/account-management';
async function Content(){const actor=await pageActor();if(actor.role!=='ADMIN'||actor.adminScope==='COURSE')return <Workspace title="沒有帳號管理權限" description="帳號與密碼重設僅供系統管理員使用。"><a href="/admin/catalog">前往課程管理</a></Workspace>;const users=await db.user.findMany({select:{id:true,username:true,displayName:true,role:true,adminScope:true,active:true,isDemo:true,version:true},orderBy:{username:'asc'}});return <Workspace title="帳號與權限" description="課程管理與系統管理分權，既有帳號及資料保留。"><AccountManagement initial={users} actorId={actor.id}/></Workspace>;}
export default function Page(){return <Suspense fallback={<LoadingPanel/>}><Content/></Suspense>;}
