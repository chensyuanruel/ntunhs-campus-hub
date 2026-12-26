import { Suspense } from 'react';
import { pageActor } from '@/lib/page-auth';
import { Workspace, LoadingPanel } from '@/components/workspace';
import { CatalogAdmin } from '@/components/catalog-admin';
import { catalogAdminData } from '@/lib/course-management';
async function Content(){const actor=await pageActor();if(actor.role!=='ADMIN')return <Workspace title="沒有課程管理權限" description="403 · 課程匯入與維護僅開放本站管理員。"><p>請使用已授權的本站管理員帳號。</p></Workspace>;return <Workspace title="課程匯入與維護" description="管理本站課程，先逐列檢查，再以固定預覽版本原子發布。"><CatalogAdmin initialData={await catalogAdminData(actor)}/></Workspace>;}
export default function Page(){return <Suspense fallback={<LoadingPanel/>}><Content/></Suspense>;}
