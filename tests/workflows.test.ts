import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import ICAL from 'ical.js';
import { db, createDb } from '../src/lib/db';
import { demoLogin, AppError, passwordLogin, createSession, actorForToken } from '../src/lib/security';
import { catalog } from '../src/lib/catalog';
import { createPlan, mutatePlan, ownedPlan } from '../src/lib/plans';
import { calendarIcs } from '../src/lib/calendar-export';
import { parseWeeks, meetingOverlaps, meetingOccurrences } from '../src/lib/course-time';
import { submitAssignment, gradeSubmission, submissionDetail, createAssignment,saveLearningResource } from '../src/lib/learning-actions';
import { saveLeave, submitLeave, reviewLeave, leaveOutcome, affectedCourses } from '../src/lib/leave-actions';
import { portfolioSave, portfolioDelete, reserve, cancelReservation, resourceSave, syncLocal, eventSave, eventDelete, feedbackCreate, feedbackReply } from '../src/lib/service-actions';
import { userSave, completedSave, accountCreate, passwordChange, deleteSelf } from '../src/lib/account-actions';
import { workspaceData, exportPersonal } from '../src/lib/workspace-data';
after(() => db.$disconnect());
const A = 'ntunhs-1151-111200002011A0', C = 'ntunhs-1151-111200002011C0';
const rejects = (fn: () => unknown, status: number) => assert.rejects(async () => fn(), e => e instanceof AppError && e.status === status);
test('real public course catalogue replaces all fictional courses; per-period gap excluded', async () => { assert.equal(await db.course.count(), 1274); assert.equal(await db.course.count({ where: { sourceKind: { not: 'PUBLIC' } } }), 0); assert.ok((await catalog({ q: A.split('-').pop() })).total); const all = await catalog({}); assert.equal(all.courses.length, 10); assert.equal((await catalog({ q: '111200002011A0', start: '11:00', end: '11:10' })).total, 0); assert.equal((await catalog({ q: '111200002011A0', start: '10:15', end: '10:20' })).total, 1); assert.equal((await catalog({ q: 'not-real' })).total, 0); });
test('all public week patterns parse; disjoint weeks and breaks do not collide', async () => { const patterns = await db.publicCourse.findMany({ select: { weeksText: true }, distinct: ['weeksText'] }); for (const p of patterns)
    assert.ok(parseWeeks(p.weeksText), p.weeksText); assert.deepEqual(parseWeeks('第1~3,11~14週'), [1, 2, 3, 11, 12, 13, 14]); assert.equal(parseWeeks('未知'), null); const m = { weekday: 1, startMinute: 480, endMinute: 600, campus: '', room: '', periodsJson: '[{"startMinute":480,"endMinute":530},{"startMinute":550,"endMinute":600}]', weeksJson: '[1,3]' }; assert.equal(meetingOverlaps(m, { ...m, weeksJson: '[2,4]' }), false); assert.equal(meetingOverlaps(m, { ...m, periodsJson: '[{"startMinute":530,"endMinute":550}]' }), false); });
test('public plans persist, dedupe, enforce ownership, conflicts and export actual weeks', async () => { const a = await demoLogin('student-a'), b = await demoLogin('student-b'), key = randomUUID(); const p = await createPlan(a, { name: '真實課程驗證', termId: 'ntunhs-1151', requestKey: key }); try {
    assert.equal((await createPlan(a, { name: p.name, termId: p.termId, requestKey: key })).id, p.id);
    await mutatePlan(a, p.id, { operation: 'add', courseId: A, version: p.version });
    let current = await ownedPlan(a, p.id);
    await rejects(() => ownedPlan(b, p.id), 404);
    await rejects(() => mutatePlan(a, p.id, { operation: 'add', courseId: A, version: current.version }), 422);
    const other = await db.course.findFirstOrThrow({ where: { id: { not: A }, meetings: { some: { weekday: current.items[0].course.meetings[0].weekday, startMinute: current.items[0].course.meetings[0].startMinute } } } });
    await rejects(() => mutatePlan(a, p.id, { operation: 'add', courseId: other.id, version: current.version }), 422);
    await mutatePlan(a, p.id, { operation: 'confirm', version: current.version });
    current = await ownedPlan(a, p.id);
    const text = calendarIcs(current);
    const root = new ICAL.Component(ICAL.parse(text));
    assert.ok(root.getAllSubcomponents('vevent').length > 0);
    assert.ok(!text.includes('教師 A'));
    const fresh = createDb(process.env.DATABASE_URL!);
    assert.equal((await fresh.plan.findUniqueOrThrow({ where: { id: p.id } })).status, 'confirmed');
    await fresh.$disconnect();
}
finally {
    await db.plan.delete({ where: { id: p.id } });
} });
test('assignment submission revisions, dedupe, grade and forged IDs reject', async () => { const a = await demoLogin('student-a'), b = await demoLogin('student-b'), ta = await demoLogin('teacher-a'), tb = await demoLogin('teacher-b'); const task = await createAssignment(ta, { courseId: A, title: '整合測試作業', instructions: '僅本站測試', dueAt: new Date(Date.now() + 86400000).toISOString(), maxScore: 100, allowLate: true, allowResubmitAfterReview: false }); try {
    const input = { assignmentId: task.id, text: '第一版作業文字', url: '', requestKey: randomUUID() };
    const first = await submitAssignment(a, input);
    assert.equal((await submitAssignment(a, input)).id, first.id);
    const second = await submitAssignment(a, { ...input, text: '第二版', requestKey: randomUUID() });
    assert.equal(second.revision, 2);
    await rejects(() => submissionDetail(b, first.id), 403);
    await rejects(() => gradeSubmission(tb, { submissionId: second.id, score: 90, feedback: '測試評語', version: 0 }), 403);
    await gradeSubmission(ta, { submissionId: second.id, score: 90, feedback: '本站測試評語', version: 0 });
    assert.equal((await submissionDetail(a, second.id)).grade?.score, 90);
    await rejects(() => submitAssignment(a, { ...input, requestKey: randomUUID() }), 422);
}
finally {
    const rows = await db.submission.findMany({ where: { assignmentId: task.id }, select: { id: true } });
    await db.grade.deleteMany({ where: { submissionId: { in: rows.map(s => s.id) } } });
    await db.submission.deleteMany({ where: { assignmentId: task.id } });
    await db.assignment.delete({ where: { id: task.id } });
} });
test('leave affects true meetings; two teachers independently review, stale version denied', async () => { const a = await demoLogin('student-a'), ta = await demoLogin('teacher-a'), tb = await demoLogin('teacher-b'); const courses = await db.course.findMany({ where: { id: { in: [A, C] } }, include: { term: true, meetings: true } }); const occurrences = courses.map(c => meetingOccurrences(c.meetings[0], c.term).find(o => o.start > new Date())!); const start = new Date(Math.min(...occurrences.map(o => o.start.getTime()))), end = new Date(Math.max(...occurrences.map(o => o.end.getTime()))); const draft = await saveLeave(a, { type: '事假（本站測試）', startAt: start.toISOString(), endAt: end.toISOString(), reason: '本站整合測試請假原因', proofNote: '', requestKey: randomUUID() }); try {
    assert.equal((await affectedCourses(a, start, end)).length, 2);
    const row = await submitLeave(a, { id: draft.id, version: draft.version, courseIds: [A, C] });
    const ra = row.reviews.find(r => r.teacherId === ta.id)!, rb = row.reviews.find(r => r.teacherId === tb.id)!;
    await rejects(() => reviewLeave(tb, { id: ra.id, version: ra.version, decision: 'approved', reason: '' }), 403);
    await reviewLeave(ta, { id: ra.id, version: ra.version, decision: 'approved', reason: '' });
    let updated = await db.leaveRequest.findUniqueOrThrow({ where: { id: draft.id }, include: { reviews: true } });
    assert.equal(leaveOutcome(updated.state, updated.reviews), '部分審核');
    await rejects(() => reviewLeave(ta, { id: ra.id, version: ra.version, decision: 'approved', reason: '' }), 409);
    await reviewLeave(tb, { id: rb.id, version: rb.version, decision: 'approved', reason: '' });
    updated = await db.leaveRequest.findUniqueOrThrow({ where: { id: draft.id }, include: { reviews: true } });
    assert.equal(updated.state, 'approved');
    assert.equal(leaveOutcome(updated.state, updated.reviews), '全數通過');
}
finally {
    await db.leaveRequest.delete({ where: { id: draft.id } });
} });
test('private portfolio CRUD/export isolation and progress excludes plans', async () => { const a = await demoLogin('student-a'), b = await demoLogin('student-b'); await portfolioSave(a, { type: '反思', title: '整合測試歷程', date: new Date().toISOString(), content: '私人測試成果', tags: '測試,學習', url: '', courseId: '', state: 'draft' }); const row = await db.portfolioEntry.findFirstOrThrow({ where: { userId: a.id, title: '整合測試歷程' } }); await rejects(() => portfolioDelete(b, { id: row.id, version: row.version }), 403); const bd = await workspaceData('portfolio', b); assert.ok(!bd.entries?.some(e => e.id === row.id)); assert.ok((await exportPersonal(a)).portfolios.some(e => e.id === row.id)); await portfolioSave(a, { id: row.id, version: row.version, type: '反思', title: '修改後歷程', date: row.date.toISOString(), content: '已修改', tags: '測試', url: '', courseId: '', state: 'published' }); await portfolioDelete(a, { id: row.id, version: row.version + 1 }); assert.equal(await db.portfolioEntry.findUnique({ where: { id: row.id } }), null); });
test('concurrent reservations allow one winner; cancellation reopens slot', async () => { const a = await demoLogin('student-a'), b = await demoLogin('student-b'); const venue = await db.venue.findFirstOrThrow({ where: { active: true } }); const day = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10); const input = { venueId: venue.id, title: '衝突驗證', participants: 1, startAt: `${day}T10:00:00+08:00`, endAt: `${day}T11:00:00+08:00` }; const results = await Promise.allSettled([reserve(a, { ...input, requestKey: randomUUID() }), reserve(b, { ...input, requestKey: randomUUID() })]); assert.equal(results.filter(r => r.status === 'fulfilled').length, 1); const win = results.find(r => r.status === 'fulfilled')!; if (win.status !== 'fulfilled')
    return; const owner = win.value.userId === a.id ? a : b; await cancelReservation(owner, { id: win.value.id, version: win.value.version }); const next = await reserve(b, { ...input, requestKey: randomUUID() }); await db.reservation.deleteMany({ where: { id: { in: [win.value.id, next.id] } } }); });
test('admin publication/unpublication and final admin guard', async () => { const a = await demoLogin('student-a'), admin = await demoLogin('admin'); const input = { kind: 'ANNOUNCEMENT', title: '整合測試公告', category: '測試', description: '管理員發布內容', url: '', sourceUrl: '', sourceStatus: 'TEST', verifiedAt: '', campus: '', address: '', pinned: false, published: true }; await rejects(() => resourceSave(a, input), 403); await resourceSave(admin, input); const row = await db.campusResource.findFirstOrThrow({ where: { title: input.title } }); assert.ok((await workspaceData('announcements', a)).resources?.some(r => r.id === row.id)); await resourceSave(admin, { ...input, id: row.id, version: row.version, published: false }); assert.ok(!(await workspaceData('announcements', a)).resources?.some(r => r.id === row.id)); const u = await db.user.findUniqueOrThrow({ where: { id: admin.id } }); await rejects(() => userSave(admin, { id: u.id, version: u.version, role: 'STUDENT', active: true }), 422); await db.campusResource.delete({ where: { id: row.id } }); });
test('local synchronization failure/retry is recoverable and notifications deduplicate', async () => { const a = await demoLogin('student-a'); const key = randomUUID(); const failed = await syncLocal(a, { requestKey: key, testFailure: true }); assert.equal(failed.status, 'failed'); const success = await syncLocal(a, { requestKey: key, retryId: failed.id }); assert.equal(success.status, 'success'); const count = await db.notification.count({ where: { userId: a.id } }); assert.equal((await syncLocal(a, { requestKey: key })).id, success.id); await syncLocal(a, { requestKey: randomUUID() }); assert.equal(await db.notification.count({ where: { userId: a.id } }), count); });
test('personal calendar and feedback persist, admin reply updates private history', async () => { const a = await demoLogin('student-a'), b = await demoLogin('student-b'), admin = await demoLogin('admin'); const event = await eventSave(a, { title: '測試事件', category: '個人', description: '私人的事件', startAt: '2026-11-03T10:00:00+08:00', endAt: '2026-11-03T11:00:00+08:00' }); await rejects(() => eventDelete(b, { id: event.id, version: event.version }), 403); await eventDelete(a, { id: event.id, version: event.version }); const f = await feedbackCreate(a, { category: '問題回報', title: '測試回饋', content: '本站整合測試回饋', requestKey: randomUUID() }); await rejects(() => feedbackReply(b, { id: f.id, version: f.version, state: 'closed', content: '越權' }), 403); await feedbackReply(admin, { id: f.id, version: f.version, state: 'closed', content: '已於本站回覆' }); assert.equal((await db.feedback.findUniqueOrThrow({ where: { id: f.id }, include: { replies: true } })).replies.length, 1); await db.feedback.delete({ where: { id: f.id } }); });
test('independent credit progress excludes failed, unrecognized and duplicate recognition keys', async () => { const admin = await demoLogin('admin'), b = await demoLogin('student-b'); try {
    for (const courseId of [A, C])
        await completedSave(admin, { userId: b.id, courseId, score: 80, passed: true, recognized: true, recognitionKey: 'same-subject' });
    const progress = await workspaceData('portfolio', b);
    const courses = await db.course.findMany({ where: { id: { in: [A, C] } } });
    assert.equal(progress.earned, Math.max(...courses.map(c => c.credits)));
    await completedSave(admin, { userId: b.id, courseId: A, score: 20, passed: false, recognized: true, recognitionKey: 'same-subject' });
    await completedSave(admin, { userId: b.id, courseId: C, score: 80, passed: true, recognized: false, recognitionKey: 'same-subject' });
    assert.equal((await workspaceData('portfolio', b)).earned, 0);
}
finally {
    await db.completedCourse.deleteMany({ where: { userId: b.id, courseId: { in: [A, C] } } });
} });
test('independent password update revokes sessions; self deletion clears private account data', async () => { const admin = await demoLogin('admin'), username = `private-${randomUUID().slice(0, 12)}`; const created = await accountCreate(admin, { username, displayName: '獨立資料處理測試', role: 'STUDENT', password: 'Independent-Password12!' }); try {
    const actor = await passwordLogin(username, 'Independent-Password12!'), session = await createSession(actor.id);
    await passwordChange(actor, { currentPassword: 'Independent-Password12!', newPassword: 'Changed-Password12!' });
    await rejects(() => actorForToken(session.token), 401);
    const fresh = await passwordLogin(username, 'Changed-Password12!');
    await deleteSelf(fresh, { confirmation: '刪除我的本站資料', password: 'Changed-Password12!' });
    const row = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
    assert.equal(row.active, false);
    assert.equal(row.passwordHash, null);
    assert.equal(row.privateNote, '');
    await rejects(() => passwordLogin(username, 'Changed-Password12!'), 401);
}
finally {
    await db.auditLog.deleteMany({ where: { actorId: created.id } });
    await db.user.delete({ where: { id: created.id } });
} });

test('learning materials require assigned teacher and own enrollment; unpublished content remains private',async()=>{const a=await demoLogin('student-a'),b=await demoLogin('student-b'),ta=await demoLogin('teacher-a'),tb=await demoLogin('teacher-b');const title=`教材測試-${randomUUID()}`;const body={courseId:C,type:'MATERIAL',title,content:'此內容只給本站C課程學生',url:'https://github.com/example/material',published:true};try{await rejects(()=>saveLearningResource(ta,body),403);await saveLearningResource(tb,body);const row=await db.campusResource.findFirstOrThrow({where:{title}});assert.ok((await workspaceData('learning',a)).learningResources?.some(r=>r.id===row.id));assert.ok(!(await workspaceData('learning',b)).learningResources?.some(r=>r.id===row.id));await saveLearningResource(tb,{...body,id:row.id,version:row.version,published:false});assert.ok(!(await workspaceData('learning',a)).learningResources?.some(r=>r.id===row.id));}finally{await db.campusResource.deleteMany({where:{title}});}});

test('leave forms preserve legacy drafts while accepting the expanded campus test categories', async () => {
    const actor = await demoLogin('student-a');
    for (const type of ['事假（本站測試）', '病假（本站測試）', '其他（本站測試）', '公假', '心理健康假', '育嬰假']) {
        const leave = await saveLeave(actor, { type, startAt: '2031-01-06T10:00:00+08:00', endAt: '2031-01-06T11:00:00+08:00', reason: '假別相容性回歸驗證', proofNote: '', requestKey: randomUUID() });
        assert.equal(leave.type, type);
        await db.leaveRequest.delete({ where: { id: leave.id } });
    }
});
