import Link from 'next/link';
import { Suspense } from 'react';
import { pageActor } from '@/lib/page-auth';
import { Workspace, LoadingPanel } from '@/components/workspace';
import { StudentAccess } from '@/components/student-access';

async function Content() {
  const actor = await pageActor();
  if (actor.role!=='ADMIN' || actor.adminScope!=='COURSE')
    return <Workspace title="沒有操作權限" description="僅限課程管理員。"><Link href="/">返回首頁</Link></Workspace>;
  return <Workspace title="學生帳號" description="新增學生或停用帳號。其他權限與密碼重設請洽系統管理員。">
    <StudentAccess/>
  </Workspace>;
}
export default function Page() {return <Suspense fallback={<LoadingPanel/>}><Content/></Suspense>;}
