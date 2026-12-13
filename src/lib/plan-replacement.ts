import { createHash } from 'node:crypto';
import { db } from './db';
import type { Prisma } from '@/generated/prisma/client';
import { AppError, type Actor } from './security';
import { ownedPlan, planAssessment, planInclude } from './plans';
import { courseInclude } from './catalog';
import { periodsOf, weeksOf, type TimeMeeting } from './course-time';

export function scheduleKnown(meetings: TimeMeeting[]) {
  return meetings.length > 0 && meetings.every(meeting => {
    try { const weeks=meeting.weeksJson?JSON.parse(meeting.weeksJson):null; const periods=meeting.periodsJson?JSON.parse(meeting.periodsJson):null; return meeting.weekday>=1&&meeting.weekday<=7&&Array.isArray(weeks)&&weeks.length>0&&weeks.every(w=>Number.isInteger(w)&&w>=1&&w<=18)&&Array.isArray(periods)&&periods.length>0&&periods.every(p=>Number.isInteger(p.startMinute)&&Number.isInteger(p.endMinute)&&p.startMinute>=0&&p.endMinute<=1440&&p.startMinute<p.endMinute); } catch { return false; }
  });
}
export function conflictIntersections(a: TimeMeeting[], b: TimeMeeting[]) {
  const hits: { weekday: number; startMinute: number; endMinute: number; weeks: number[] }[] = [];
  for (const x of a) for (const y of b) {
    if (x.weekday !== y.weekday) continue;
    const weeks = weeksOf(x).filter(week => weeksOf(y).includes(week));
    if (!weeks.length) continue;
    for (const p of periodsOf(x)) for (const q of periodsOf(y)) {
      const startMinute = Math.max(p.startMinute, q.startMinute), endMinute = Math.min(p.endMinute, q.endMinute);
      if (startMinute < endMinute) hits.push({ weekday: x.weekday, startMinute, endMinute, weeks });
    }
  }
  return hits;
}
type Tx = Prisma.TransactionClient;
async function inspect(actor: Actor, planId: string, courseId: string, tx: Tx) {
  const plan = await ownedPlan(actor, planId, tx);
  if (plan.archivedReason) throw new AppError(422, 'ARCHIVED_PLAN', plan.archivedReason);
  if (plan.status !== 'draft') throw new AppError(409, 'PLAN_CONFIRMED', '請先回到編輯模式。');
  const candidate = await tx.course.findUnique({ where: { id: courseId }, include: courseInclude });
  if (!candidate?.active || !candidate.scheduleVerified || candidate.termId !== plan.termId) throw new AppError(422, 'INVALID_COURSE', '課程已下架、學期不同或時段尚未驗證。');
  if (!scheduleKnown(candidate.meetings) || plan.items.some(item => !scheduleKnown(item.course.meetings))) throw new AppError(422, 'SCHEDULE_UNKNOWN', '存在週次或時段未確認的課程，請先核對，不能自動替換。');
  if (plan.items.some(item => item.courseId === courseId)) throw new AppError(422, 'DUPLICATE_COURSE', '課程已在試排中。');
  const conflicts = plan.items.flatMap(item => {
    const intersections = conflictIntersections(candidate.meetings, item.course.meetings);
    return intersections.length ? [{ courseId: item.courseId, name: item.course.name, version: item.course.version, intersections }] : [];
  });
  const previewToken = createHash('sha256').update(JSON.stringify({ planId, version: plan.version, items: plan.items.map(item => [item.courseId, item.course.version]), candidate: [candidate.id, candidate.version], conflicts })).digest('hex');
  return { plan, candidate, conflicts, previewToken };
}
export async function replacementPreview(actor: Actor, planId: string, courseId: string) {
  return db.$transaction(async tx => {
    const { plan, candidate, conflicts, previewToken } = await inspect(actor, planId, courseId, tx);
    return { planId, planVersion: plan.version, candidate: { id: candidate.id, name: candidate.name, code: candidate.code }, conflicts, previewToken, notice: '僅替換本站試排，不送交學校。' };
  });
}
export async function replacePlanCourses(actor: Actor, planId: string, input: { version: number; courseId: string; previewToken: string }) {
  return db.$transaction(async tx => {
    const { plan, candidate, conflicts, previewToken } = await inspect(actor, planId, input.courseId, tx);
    if (plan.version !== input.version || previewToken !== input.previewToken) throw new AppError(409, 'PREVIEW_STALE', '方案或課程已更新，請重新預覽並確認；原課表未變動。');
    const removeIds = new Set(conflicts.map(item => item.courseId));
    const proposed = { ...plan, items: [...plan.items.filter(item => !removeIds.has(item.courseId)), { id: 'preview', planId, courseId: candidate.id, sourceVersion: candidate.version, createdAt: new Date(), updatedAt: new Date(), course: candidate }] };
    const assessment = await planAssessment(proposed, tx);
    if (assessment.errors.length) throw new AppError(422, 'INVALID_PLAN', assessment.errors.join(' '));
    const changed = await tx.plan.updateMany({ where: { id: planId, userId: actor.id, version: input.version }, data: { version: { increment: 1 } } });
    if (changed.count !== 1) throw new AppError(409, 'VERSION_CONFLICT', '方案已更新，請重新確認。');
    await tx.planItem.deleteMany({ where: { planId, courseId: { in: [...removeIds] } } });
    await tx.planItem.create({ data: { planId, courseId: candidate.id, sourceVersion: candidate.version } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: 'PLAN_ATOMIC_REPLACEMENT', targetId: planId } });
    const updated = await tx.plan.findUniqueOrThrow({ where: { id: planId }, include: planInclude });
    return { ...updated, assessment: await planAssessment(updated, tx) };
  });
}
