import { Suspense } from 'react';
import { connection } from 'next/server';
import { currentActor } from '@/lib/http';
import { pageActor } from '@/lib/page-auth';
import { workspaceData, resourceKinds } from '@/lib/workspace-data';
import { AppError } from '@/lib/security';
import { db } from '@/lib/db';
import { Workspace, LoadingPanel } from './workspace';
import { FeatureClient, type FeatureData } from './feature-client';
export const titles: Record<string, string> = { learning: '學習工作區', portfolio: '私人學習歷程', leave: '本站請假', 'review-leave': '逐課請假審核', announcements: '校園公告', calendar: '個人行事曆', map: '校園位置導覽', library: '圖書資源', reservations: '本站場地預約', life: '生活服務', feedback: '意見回饋', portal: '官方入口', notifications: '通知中心', preferences: '個人偏好與資料', sync: '本站模擬同步', admin: '管理工作區' };
async function Content({ view }: {
    view: string;
}) { await connection(); let actor = null; if (Object.hasOwn(resourceKinds,view)) {
    try {
        actor = await currentActor();
    }
    catch (e) {
        if (!(e instanceof AppError && e.status === 401))
            throw e;
    }
}
else
    actor = await pageActor(); let data: unknown; let denied = ''; try {
    data = actor ? await workspaceData(view, actor) : { resources: await db.campusResource.findMany({ where: { kind: resourceKinds[view], published: true }, orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }] }), favorites: [] };
}
catch (e) {
    if (e instanceof AppError && e.status === 403)
        denied = e.message;
    else
        throw e;
} if (denied)
    return <Workspace title="沒有此功能的權限" description="403 · 請使用符合角色的工作區。"><p>{denied}</p></Workspace>; return <Workspace title={titles[view]} description="非官方私人測試平台。公開來源另附查核日期；所有提交僅儲存於本站，未送交學校。"><FeatureClient view={view} actor={actor} now={new Date().toISOString()} initial={JSON.parse(JSON.stringify(data)) as FeatureData}/></Workspace>; }
export function FeaturePage({ view }: {
    view: string;
}) { return <Suspense fallback={<LoadingPanel />}><Content view={view}/></Suspense>; }
