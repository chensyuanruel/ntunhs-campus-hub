import {useCurrentFixture,restoreCurrentFixture} from '../helpers/current-plan-fixture';
import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import ICAL from 'ical.js';
const headers = { Origin: (process.env.CAMPUS_TEST_ORIGIN??'http://127.0.0.1:3101') };
const A = 'ntunhs-1151-111200002011A0';
test('T01 public course search → student plan → real course timetable and ICS', async ({ page }) => {
    await page.goto('/courses?q=111200002011A0');
    await expect(page.getByRole('heading', { name: '找到 1 門課程' })).toBeVisible();
    await page.getByRole('link', { name: '查看課程與加入方案' }).click();
    await expect(page.getByRole('heading', { name: '進階國文', exact: true })).toBeVisible();
    await page.request.post('/api/auth/demo', { headers, data: { accountId: 'student-a' } });
    const created = await page.request.post('/api/plans', { headers, data: { name: `公開規劃-${randomUUID()}`, termId: 'ntunhs-1151', requestKey: randomUUID() } });
    expect(created.status()).toBe(201);
    const plan = (await created.json()).plan;
    const previousCurrent=useCurrentFixture(plan.id);
    try {
        await page.goto(`/courses/${A}`);
        await page.getByRole('button', { name: '加入我的試排', exact: true }).click();
        await expect(page.getByRole('main').getByRole('status')).toHaveText('已加入你的目前試排。');
        await page.goto(`/timetable?plan=${plan.id}`);
        await expect(page.getByRole('heading', { name: '我的模擬週課表' })).toBeVisible();
        await page.getByRole('button', { name: '清單視圖（適合手機）' }).click();
        await expect(page.getByRole('main').getByRole('link', { name: '進階國文', exact: true })).toBeVisible();
        const download=page.waitForEvent('download');
        await page.getByRole('button',{name:'匯入 Google 日曆'}).click();
        expect((await download).suggestedFilename()).toMatch(/\.ics$/);
        await expect(page.getByRole('link',{name:/前往 Google 日曆匯入/})).toHaveAttribute('href','https://calendar.google.com/calendar/r/settings/export');
        const ics = await page.request.get(`/api/plans/${plan.id}/export?format=ics`);
        expect(ics.status()).toBe(200);
        expect(new ICAL.Component(ICAL.parse(await ics.text())).getAllSubcomponents('vevent').length).toBeGreaterThan(0);
        await page.goto('/planner?term=ntunhs-1151');
        await page.getByRole('button',{name:'一鍵模擬加選'}).click();
        await expect(page.getByText('模擬結果 · 未送交校方')).toBeVisible();
        await expect(page.getByRole('button',{name:'複製預排課程清單'})).toBeVisible();
        await page.goto('/timetable?plan='+plan.id);
        await page.reload();
        await expect(page.getByRole('main').getByRole('heading', { name: plan.name, exact: true })).toBeVisible();
    }
    finally {
        const row = (await (await page.request.get(`/api/plans/${plan.id}`)).json()).plan;
        await page.request.patch(`/api/plans/${plan.id}`, { headers, data: { operation: 'delete', version: row.version } });restoreCurrentFixture(previousCurrent);
    }
});
test('T05 browser private portfolio create, edit, export and delete', async ({ page }) => { await page.request.post('/api/auth/demo', { headers, data: { accountId: 'student-a' } }); await page.goto('/portfolio'); const form = page.locator('section').filter({ has: page.getByRole('heading', { name: '新增私人歷程', exact: true }) }); const title = `瀏覽器歷程-${randomUUID()}`; await form.getByLabel('標題', { exact: true }).fill(title); await form.getByLabel('說明', { exact: true }).fill('只儲存在本站的成果'); await form.getByRole('button', { name: '新增歷程', exact: true }).click(); await expect(page.getByRole('status')).toHaveText('本站模擬完成，未送交學校'); await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible(); await page.reload(); const entry = page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) }); await entry.getByText('編輯歷程', { exact: true }).click(); await entry.getByLabel('說明', { exact: true }).fill('修改後的成果'); await entry.getByRole('button', { name: '儲存本站資料', exact: true }).click(); await expect(entry.locator('p.preserve-lines').filter({ hasText: '修改後的成果' })).toBeVisible(); const exported = await page.request.get('/api/workspace?view=export'); expect(JSON.stringify(await exported.json())).toContain(title); page.once('dialog', d => d.accept()); await entry.getByRole('button', { name: '刪除歷程' }).click(); await expect(page.getByRole('heading', { name: title, exact: true })).toHaveCount(0); });
test('T04 HTTP assignment submission + teacher grade; another student is isolated', async ({ playwright }) => { const a = await playwright.request.newContext({ baseURL: (process.env.CAMPUS_TEST_ORIGIN??'http://127.0.0.1:3101') }), ta = await playwright.request.newContext({ baseURL: (process.env.CAMPUS_TEST_ORIGIN??'http://127.0.0.1:3101') }), b = await playwright.request.newContext({ baseURL: (process.env.CAMPUS_TEST_ORIGIN??'http://127.0.0.1:3101') }); try {
    for (const [r, id] of [[a, 'student-a'], [ta, 'teacher-a'], [b, 'student-b']] as const)
        await r.post('/api/auth/demo', { headers, data: { accountId: id } });
    const created = await ta.post('/api/workspace/assignment-create', { headers, data: { courseId: A, title: 'HTTP流程作業', instructions: '測試題目', dueAt: new Date(Date.now() + 86400000).toISOString(), maxScore: 100, allowLate: true, allowResubmitAfterReview: false } });
    expect(created.status()).toBe(200);
    const assignment = (await created.json()).result;
    const body = { assignmentId: assignment.id, text: 'HTTP作業內容', url: '', requestKey: randomUUID() };
    const result = await a.post('/api/workspace/submit-assignment', { headers, data: body });
    expect(result.status()).toBe(200);
    const sub = (await result.json()).result;
    expect((await (await a.post('/api/workspace/submit-assignment', { headers, data: body })).json()).result.id).toBe(sub.id);
    expect((await b.post('/api/workspace/grade-submission', { headers, data: { submissionId: sub.id, version: 0, score: 100, feedback: '越權' } })).status()).toBe(403);
    expect((await ta.post('/api/workspace/grade-submission', { headers, data: { submissionId: sub.id, version: 0, score: 88, feedback: '本站HTTP評閱' } })).status()).toBe(200);
    const ad = await (await a.get('/api/workspace?view=learning')).json();
    expect(JSON.stringify(ad)).toContain('本站HTTP評閱');
    const bd = await (await b.get('/api/workspace?view=learning')).json();
    expect(JSON.stringify(bd)).not.toContain('HTTP作業內容');
}
finally {
    await Promise.all([a.dispose(), ta.dispose(), b.dispose()]);
} });
test('T10 all eight service links work and mobile forms do not overflow', async ({ page }) => { test.setTimeout(60000); const errors: string[] = []; const remote: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('request', r => { if (!['127.0.0.1', 'localhost'].includes(new URL(r.url()).hostname))
    remote.push(new URL(r.url()).hostname); }); await page.request.post('/api/auth/demo', { headers, data: { accountId: 'student-a' } }); for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/announcements', '/calendar', '/map', '/library', '/reservations', '/life', '/feedback', '/learning', '/leave', '/portfolio', '/progress', '/preferences', '/portal', '/notifications', '/sync']) {
        await page.goto(route);
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
        const fits=await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        // Collect expensive layout diagnostics only on a failed viewport check.
        const detail=fits?'':JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent?.slice(0,30)}))));
        expect(fits,`${width} ${route}: ${detail}`).toBe(true);
    }
    await page.screenshot({ path: `test-results/full-services-${width}.png`, fullPage: true });
} expect(errors).toEqual([]); expect(remote).toEqual([]); });
test('T07/T08 public hidden resource, admin authority, origin and unknown ID guard', async ({ request }) => { await request.post('/api/auth/demo', { headers, data: { accountId: 'student-a' } }); expect((await request.get('/api/workspace?view=admin')).status()).toBe(403); expect((await request.post('/api/workspace/user-save', { headers, data: { id: 'student-a', version: 1, role: 'ADMIN', active: true } })).status()).toBe(403); expect((await request.post('/api/workspace/portfolio-delete', { headers, data: { id: 'unknown', version: 1 } })).status()).toBe(404); expect((await request.post('/api/workspace/sync', { headers: { Origin: 'https://example.com' }, data: { requestKey: randomUUID() } })).status()).toBe(403); await request.post('/api/auth/logout', { headers }); expect((await request.get('/api/workspace?view=portfolio')).status()).toBe(401); expect((await request.post('/api/workspace/sync', { headers, data: { requestKey: randomUUID() } })).status()).toBe(401); });
test('T03 browser leave draft → two separate teacher reviews → student notification', async ({ page }) => { let id = ''; const reason = `逐課審核測試-${randomUUID()}`; try {
    await page.request.post('/api/auth/demo', { headers, data: { accountId: 'student-a' } });
    await page.goto('/leave');
    const form = page.locator('section').filter({ has: page.getByRole('heading', { name: '請假申請表', exact: true }) });
    await form.getByLabel('請假開始時間（台北時間） *', { exact: true }).fill('2026-11-02T10:00');
    await form.getByLabel('請假結束時間（台北時間） *', { exact: true }).fill('2026-11-06T10:00');
    await form.getByLabel('請假事由（至少 5 個字） *', { exact: true }).fill(reason);
    await form.getByRole('button', { name: '建立假單並自動比對課程' }).click();
    await expect(page.getByRole('status')).toHaveText('本站模擬完成，未送交學校');
    const requests = (await (await page.request.get('/api/workspace?view=leave')).json()).requests;
    id = requests.find((r: {
        reason: string;
    }) => r.reason === reason).id;
    const item = page.locator('section').filter({ has: page.locator('p.preserve-lines').filter({ hasText: reason }) });
    await expect(item.getByRole('button', { name: /送出請假申請/ })).toBeEnabled();
    await item.getByRole('button', { name: /送出請假申請/ }).click();
    await expect(item.getByText('待審核',{exact:true}).first()).toBeVisible();
    for (const teacher of ['teacher-a', 'teacher-b']) {
        await page.request.post('/api/auth/demo', { headers, data: { accountId: teacher } });
        await page.goto('/review/leave');
        const review = page.locator('section').filter({ has: page.locator('p').filter({ hasText: reason }) });
        await review.getByRole('button', { name: '送出此課程的本站審核' }).click();
        await expect(page.getByRole('status')).toHaveText('本站模擬完成，未送交學校');
    }
    await page.request.post('/api/auth/demo', { headers, data: { accountId: 'student-a' } });
    await page.goto('/leave');
    const final = page.locator('section').filter({ has: page.locator('p.preserve-lines').filter({ hasText: reason }) });
    await expect(final.getByText(/全數通過/).first()).toBeVisible();
    await page.goto('/notifications');
    await expect(page.getByRole('main').getByRole('heading', { name: /本站請假審核結果已更新/ }).first()).toBeVisible();
}
finally {
    if (id)
        cleanup('leave', id);
} });
test('T07 browser admin publishes and hides an announcement', async ({ page }) => { const title = `公告維護-${randomUUID()}`; try {
    await page.request.post('/api/auth/demo', { headers, data: { accountId: 'admin' } });
    await page.goto('/admin');
    const form = page.locator('section').filter({ has: page.getByRole('heading', { name: '新增公告／資源', exact: true }) });
    await form.getByLabel('標題', { exact: true }).fill(title);
    await form.getByLabel('分類', { exact: true }).fill('測試分類');
    await form.getByLabel('說明', { exact: true }).fill('此公告僅是本站瀏覽器測試');
    await form.getByRole('button', { name: '新增本站資源' }).click();
    await expect(page.getByRole('status')).toHaveText('本站模擬完成，未送交學校');
    const publicRows = (await (await page.request.get('/api/workspace?view=announcements')).json()).resources;
    expect(publicRows.some((r: {
        title: string;
    }) => r.title === title)).toBe(true);
    const entry = page.locator('section').filter({ has: page.getByRole('heading', { name: `${title} · 已發布`, exact: true }) });
    await entry.getByText('修改、置頂或下架', { exact: true }).click();
    await entry.getByLabel('公開於本站', { exact: true }).uncheck();
    await entry.getByRole('button', { name: '儲存本站資料', exact: true }).click();
    await expect(page.getByRole('heading', { name: `${title} · 已下架`, exact: true })).toBeVisible();
    const hidden = (await (await page.request.get('/api/workspace?view=announcements')).json()).resources;
    expect(hidden.some((r: {
        title: string;
    }) => r.title === title)).toBe(false);
}
finally {
    cleanup('resource', title);
} });
function cleanup(kind: 'leave' | 'resource', value: string) { const sql = kind === 'leave' ? 'DELETE FROM LeaveRequest WHERE id=?' : 'DELETE FROM CampusResource WHERE title=?'; const result = spawnSync('python3', ['-c', "import sqlite3,sys; c=sqlite3.connect('prisma/p1-test.db'); c.execute('PRAGMA foreign_keys=ON'); c.execute(sys.argv[1],(sys.argv[2],)); c.commit(); c.close()", sql, value], { encoding: 'utf8' }); if (result.status !== 0)
    throw new Error('隔離測試資料清理失敗'); }
test('calendar month, personal event and reservation cancellation are operable in browser',async({page})=>{await page.request.post('/api/auth/demo',{headers,data:{accountId:'student-a'}});const title=`日程與預約-${randomUUID()}`;await page.goto('/calendar');const create=page.locator('section').filter({has:page.getByRole('heading',{name:'新增個人事件',exact:true})});await create.getByLabel('事件名稱',{exact:true}).fill(title);await create.getByLabel('開始（台北時間）',{exact:true}).fill('2026-11-11T12:00');await create.getByLabel('結束（台北時間）',{exact:true}).fill('2026-11-11T13:00');await create.getByRole('button',{name:'新增個人事件'}).click();await expect(page.getByRole('status')).toHaveText('本站模擬完成，未送交學校');await page.getByLabel('月份',{exact:true}).fill('2026-11');await page.getByLabel('檢視',{exact:true}).selectOption('month');await expect(page.getByRole('region',{name:'可水平捲動的月份日曆'})).toBeVisible();expect(await page.locator('.month-cell').count()).toBe(30);await expect(page.locator('.month-cell').filter({hasText:title})).toBeVisible();await page.getByLabel('檢視',{exact:true}).selectOption('list');const event=page.locator('article').filter({has:page.getByRole('heading',{name:title,exact:true})});page.once('dialog',d=>d.accept());await event.getByRole('button',{name:'刪除事件'}).click();await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(0);
 await page.goto('/reservations');const form=page.locator('section').filter({has:page.getByRole('heading',{name:'建立本站測試預約',exact:true})});const day=new Date(Date.now()+45*86400000).toISOString().slice(0,10);await form.getByLabel('預約用途',{exact:true}).fill(title);await form.getByLabel('人數',{exact:true}).fill('1');await form.getByLabel('開始（台北時間）',{exact:true}).fill(`${day}T12:00`);await form.getByLabel('結束（台北時間）',{exact:true}).fill(`${day}T13:00`);await form.getByRole('button',{name:'建立本站預約'}).click();await expect(page.getByRole('status')).toHaveText('本站模擬完成，未送交學校');const reservation=page.locator('article').filter({has:page.getByRole('heading',{name:new RegExp(title)})});await reservation.getByRole('button',{name:'取消此本站預約'}).click();await expect(reservation).toContainText('已取消');});
