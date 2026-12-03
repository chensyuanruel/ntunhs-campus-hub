import { z } from "zod";
import { db } from "./db";
import { AppError, requireRole, type Actor } from "./security";
import { dateSchema, validRange, versionCheck, own, audit, notify } from "./action-support";
import { meetingOccurrences, intersects } from "./course-time";
const saveSchema = z.object({ id: z.string().optional(), version: z.number().int().positive().optional(), type: z.enum(["事假（本站測試）", "病假（本站測試）", "其他（本站測試）", "事假", "病假", "公假", "生理假", "心理健康假", "喪假", "產假", "育嬰假"]), startAt: dateSchema, endAt: dateSchema, reason: z.string().trim().min(5).max(1000), proofNote: z.string().max(500), requestKey: z.string().uuid() }).strict();
export async function affectedCourses(actor: Actor, start: Date, end: Date) { requireRole(actor, ["STUDENT"]); validRange(start, end); const courses = await db.course.findMany({ where: { enrollments: { some: { userId: actor.id } } }, include: { term: true, meetings: true, teaching: { include: { teacher: { select: { id: true, displayName: true, active: true,role:true } } } } } }); return courses.filter(c => c.meetings.some(m => meetingOccurrences(m, c.term).some(t => intersects(start, end, t.start, t.end)))); }
export async function saveLeave(actor: Actor, input: unknown) {
    requireRole(actor, ["STUDENT"]);
    const d = saveSchema.parse(input);
    const startAt = new Date(d.startAt), endAt = new Date(d.endAt);
    validRange(startAt, endAt);
    if (endAt.getTime() - startAt.getTime() > 31 * 86400000)
        throw new AppError(422, "RANGE_TOO_LONG", "一次最多申請31天的本站測試請假。");
    return db.$transaction(async (tx) => {
        if (d.id) {
            const old = await tx.leaveRequest.findUnique({ where: { id: d.id } });
            if (!old)
                throw new AppError(404, "NOT_FOUND", "找不到草稿。");
            own(actor, old.userId);
            if (old.state !== "draft")
                throw new AppError(409, "STATE_CONFLICT", "只可修改草稿；退回的紀錄可另建新草稿。");
            versionCheck(old.version, d.version ?? 0);
            const row = await tx.leaveRequest.update({ where: { id: old.id }, data: { type: d.type, startAt, endAt, reason: d.reason, proofNote: d.proofNote, version: { increment: 1 } } });
            await audit(tx, actor, "LEAVE_DRAFT_UPDATED", row.id);
            return row;
        }
        const old = await tx.leaveRequest.findUnique({ where: { userId_requestKey: { userId: actor.id, requestKey: d.requestKey } } });
        if (old){if(old.type!==d.type||old.startAt.getTime()!==startAt.getTime()||old.endAt.getTime()!==endAt.getTime()||old.reason!==d.reason||old.proofNote!==d.proofNote)throw new AppError(409,"REQUEST_CONFLICT","重送識別碼與原草稿內容不一致。");return old;}
        const row = await tx.leaveRequest.create({ data: { userId: actor.id, type: d.type, startAt, endAt, reason: d.reason, proofNote: d.proofNote, requestKey: d.requestKey } });
        await tx.leaveTimeline.create({ data: { requestId: row.id, actorLabel: actor.role === "TEACHER" ? "本站教師" : "本站學生", action: "建立草稿" } });
        await audit(tx, actor, "LEAVE_DRAFT_CREATED", row.id);
        return row;
    });
}
export async function submitLeave(actor: Actor, input: unknown) {
    requireRole(actor, ["STUDENT"]);
    const d = z.object({ id: z.string(), version: z.number().int().positive(), courseIds: z.array(z.string()).min(1).max(20) }).strict().parse(input);
    const original = await db.leaveRequest.findUnique({ where: { id: d.id } });
    if (!original)
        throw new AppError(404, "NOT_FOUND", "找不到假單。");
    own(actor, original.userId);
    const affected = await affectedCourses(actor, original.startAt, original.endAt);
    const selected = affected.filter(c => d.courseIds.includes(c.id));
    if (new Set(d.courseIds).size !== selected.length)
        throw new AppError(422, "INVALID_COURSES", "只能提交與你的本站課表時段有交集的課程。");
    if (selected.some(c => !c.teaching.some(t => t.teacher.active&&t.teacher.role==="TEACHER")))
        throw new AppError(422, "NO_REVIEWER", "有課程尚未指定本站測試審查教師，請由管理員設定。");
    return db.$transaction(async (tx) => {
        const row = await tx.leaveRequest.findUniqueOrThrow({ where: { id: d.id } });
        versionCheck(row.version, d.version);
        if (row.state !== "draft")
            throw new AppError(409, "STATE_CONFLICT", "假單已提交或取消。");
        const duplicate = await tx.leaveRequest.findFirst({ where: { userId: actor.id, id: { not: row.id }, state: { in: ["submitted", "approved"] }, startAt: { lt: row.endAt }, endAt: { gt: row.startAt } } });
        if (duplicate)
            throw new AppError(409, "DUPLICATE_LEAVE", "此期間已有有效的本站申請，請先檢查原紀錄。");
        await tx.leaveRequest.update({ where: { id: row.id }, data: { state: "submitted", version: { increment: 1 } } });
        for (const c of selected)
            for (const t of c.teaching.filter(t => t.teacher.active&&t.teacher.role==="TEACHER")) {
                const review = await tx.leaveReview.create({ data: { requestId: row.id, courseId: c.id, teacherId: t.teacherId } });
                await notify(tx, t.teacherId, `leave:${review.id}`, "REVIEW", `本站假單待審：${c.name}`, "/review/leave");
            }
        await tx.leaveTimeline.create({ data: { requestId: row.id, actorLabel: actor.role === "TEACHER" ? "本站教師" : "本站學生", action: "送交本站教師逐課審核", note: "未送交學校；不改變正式缺席紀錄。" } });
        await audit(tx, actor, "LEAVE_SUBMITTED", row.id);
        return tx.leaveRequest.findUniqueOrThrow({ where: { id: row.id }, include: { reviews: true, timeline: true } });
    });
}
export async function cancelLeave(actor: Actor, input: unknown) {requireRole(actor,["STUDENT"]); const d = z.object({ id: z.string(), version: z.number().int().positive() }).strict().parse(input); return db.$transaction(async (tx) => { const row = await tx.leaveRequest.findUnique({ where: { id: d.id }, include: { reviews: true } }); if (!row)
    throw new AppError(404, "NOT_FOUND", "找不到假單。"); own(actor, row.userId); versionCheck(row.version, d.version); if (!["draft", "submitted"].includes(row.state))
    throw new AppError(409, "STATE_CONFLICT", "只能取消草稿或待審中的申請。"); await tx.leaveRequest.update({ where: { id: row.id }, data: { state: "cancelled", version: { increment: 1 } } }); for (const r of row.reviews)
    await notify(tx, r.teacherId, `leave-cancelled:${row.id}`, "REVIEW", "本站假單已取消", "/review/leave"); await tx.leaveTimeline.create({ data: { requestId: row.id, actorLabel: actor.role === "TEACHER" ? "本站教師" : "本站學生", action: "取消申請" } }); await audit(tx, actor, "LEAVE_CANCELLED", row.id); return { id: row.id }; }); }
export function leaveOutcome(state: string, reviews: {
    status: string;
}[]) { if (state === "draft")
    return "草稿"; if (state === "cancelled")
    return "已取消"; const pending = reviews.filter(r => r.status === "pending").length; if (pending === reviews.length)
    return "待審"; if (pending)
    return "部分審核"; return reviews.some(r => r.status === "rejected") ? "含退回" : "全數通過"; }
export async function reviewLeave(actor: Actor, input: unknown) {
    requireRole(actor, ["TEACHER"]);
    const d = z.object({ id: z.string(), version: z.number().int().positive(), decision: z.enum(["approved", "rejected"]), reason: z.string().trim().max(1000) }).strict().refine(d => d.decision !== "rejected" || d.reason.length >= 3, "退回時請填寫理由。").parse(input);
    return db.$transaction(async (tx) => {
        const row = await tx.leaveReview.findUnique({ where: { id: d.id }, include: { request: true } });
        if (!row)
            throw new AppError(404, "NOT_FOUND", "找不到審核項目。");
        if (row.teacherId !== actor.id || !await tx.teachingAssignment.findUnique({ where: { teacherId_courseId: { teacherId: actor.id, courseId: row.courseId } } }))
            throw new AppError(403, "FORBIDDEN", "你只能審核分配給自己的課程項目。");
        versionCheck(row.version, d.version);
        if (row.status !== "pending" || row.request.state !== "submitted")
            throw new AppError(409, "STATE_CONFLICT", "此項目已審核或假單已取消。");
        await tx.leaveReview.update({ where: { id: row.id }, data: { status: d.decision, reason: d.reason, decidedAt: new Date(), version: { increment: 1 } } });
        const all = await tx.leaveReview.findMany({ where: { requestId: row.requestId } });
        const state = all.some(r => r.status === "pending") ? "submitted" : all.some(r => r.status === "rejected") ? "rejected" : "approved";
        await tx.leaveRequest.update({ where: { id: row.requestId }, data: { state, version: { increment: 1 } } });
        await tx.leaveTimeline.create({ data: { requestId: row.requestId, actorLabel: actor.role === "TEACHER" ? "本站教師" : "本站學生", action: d.decision === "approved" ? "通過一門課程項目" : "退回一門課程項目", note: d.reason } });
        await notify(tx, row.request.userId, `leave-decision:${row.id}`, "REVIEW", "本站請假審核結果已更新", "/leave");
        await audit(tx, actor, "LEAVE_REVIEWED", row.id);
        return { id: row.id, state };
    });
}
