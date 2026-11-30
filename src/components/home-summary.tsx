import Link from 'next/link';
import { currentActor } from '@/lib/http';
import { AppError } from '@/lib/security';
import { db } from '@/lib/db';
import { meetingOccurrences, taipeiDay } from '@/lib/course-time';
export async function HomeSummary() { let actor = null; try {
    actor = await currentActor();
}
catch (e) {
    if (!(e instanceof AppError && e.status === 401))
        throw e;
} const [snapshot, news] = await Promise.all([db.publicCourseImport.findFirst({ orderBy: { verifiedAt: 'desc' } }), db.campusResource.findMany({ where: { kind: 'ANNOUNCEMENT', published: true }, orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }], take: 3 })]); let today: {
    id: string;
    name: string;
    time: string;
}[] = [], pending = 0, unread = 0; if (actor) {
    const preference = await db.userPreference.findUnique({ where: { userId: actor.id } });
    const plan = await db.plan.findFirst({ where: { userId: actor.id, ...(preference?.preferredPlanId ? { id: preference.preferredPlanId } : {}) }, orderBy: { createdAt: 'desc' }, include: { term: true, items: { include: { course: { include: { meetings: true } } } } } });
    const day = taipeiDay(new Date());
    today = plan?.items.flatMap(i => i.course.meetings.flatMap(m => meetingOccurrences(m, plan.term).filter(o => taipeiDay(o.start) === day).map(o => ({ id: `${i.id}-${o.start.toISOString()}`, name: i.course.name, time: `${new Date(o.start.getTime()+28800000).toISOString().slice(11,16)}–${new Date(o.end.getTime()+28800000).toISOString().slice(11,16)}` })))) ?? [];
    const [assignments, notifications] = await Promise.all([db.assignment.findMany({ where: { course: { enrollments: { some: { userId: actor.id } } } }, include: { submissions: { where: { userId: actor.id }, take: 1 } } }), db.notification.count({ where: { userId: actor.id, readAt: null } })]);
    pending = assignments.filter(a => !a.submissions.length).length;
    unread = notifications;
} return <section className="wrap home-summary"><div className="section-heading"><div><p className="eyebrow">YOUR DAY AT A GLANCE</p><h2>{actor ? `${actor.displayName} 的今日摘要` : '開始規劃你的校園日常'}</h2></div><Link href={actor ? '/dashboard' : '/login'}>{actor ? '前往個人儀表板 →' : '登入本站查看私人待辦 →'}</Link></div><p className="hint">公開課程快照：{snapshot?.courseCount.toLocaleString('zh-TW') ?? 0}門 · 查核時間 {snapshot?.verifiedAt.toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' }) ?? '尚未匯入'}。所有學務操作僅本站測試。</p><div className="news-grid"><article><h3>今日方案課表</h3>{today.length ? today.map(t => <p key={t.id}>{t.time} · {t.name}</p>) : <p>{actor ? '今日沒有排定的方案課程；可在個人偏好指定課表方案。' : '登入後顯示自己方案的今日課程。'}</p>}<Link href="/timetable">查看方案課表 →</Link></article><article><h3>本站待辦</h3><p>{actor ? `尚未繳交 ${pending} 份作業 · 未讀通知 ${unread} 則` : '私人作業與通知需登入後查看。'}</p><Link href="/learning">前往學習工作區 →</Link></article><article><h3>近期本站公告</h3>{news.map(n => <p key={n.id}>{n.title}（{n.sourceStatus === 'VERIFIED' ? '附核實來源' : '本站測試'}）</p>)}<Link href="/announcements">閱讀公告 →</Link></article></div></section>; }
