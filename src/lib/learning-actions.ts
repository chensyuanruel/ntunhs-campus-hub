import { z } from "zod";
import { db } from "./db";
import { AppError, requireRole, type Actor } from "./security";
import { dateSchema, linkSchema, own, versionCheck, audit, notify } from "./action-support";
const assignmentSchema = z.object({ courseId: z.string(), title: z.string().trim().min(1).max(150), instructions: z.string().trim().min(1).max(4000), dueAt: dateSchema, maxScore: z.number().int().min(1).max(1000), allowLate: z.boolean(), allowResubmitAfterReview: z.boolean() }).strict();
async function teacherCourse(actor: Actor, courseId: string) { requireRole(actor, ["TEACHER"]); if (!await db.teachingAssignment.findUnique({ where: { teacherId_courseId: { teacherId: actor.id, courseId } } }))
    throw new AppError(403, "FORBIDDEN", "你沒有這門課的本站測試授課權限。"); }
export async function createAssignment(actor: Actor, input: unknown) { const d = assignmentSchema.parse(input); await teacherCourse(actor, d.courseId); return db.$transaction(async (tx) => { const row = await tx.assignment.create({ data: { ...d, dueAt: new Date(d.dueAt) } }); const recipients = await tx.enrollment.findMany({ where: { courseId: d.courseId } }); for (const r of recipients)
    await notify(tx, r.userId, `assignment:${row.id}`, "ASSIGNMENT", `新增本站作業：${d.title}`, `/learning?course=${d.courseId}`); await audit(tx, actor, "ASSIGNMENT_CREATED", row.id); return row; }); }
export async function editAssignment(actor: Actor, input: unknown) { const d = assignmentSchema.extend({ id: z.string(), version: z.number().int().positive() }).parse(input); await teacherCourse(actor, d.courseId); return db.$transaction(async (tx) => { const old = await tx.assignment.findUniqueOrThrow({ where: { id: d.id } }); if (old.courseId !== d.courseId)
    throw new AppError(403, "FORBIDDEN", "不能把作業移到其他課程。"); versionCheck(old.version, d.version); if (await tx.grade.findFirst({ where: { submission: { assignmentId: old.id }, score: { gt: d.maxScore } } }))
    throw new AppError(422, "SCORE_RANGE", "已有評分超過新滿分，請先調整評分或提高滿分。"); const { id, version, ...fields } = d; const changed = await tx.assignment.updateMany({ where: { id, version }, data: { ...fields, dueAt: new Date(d.dueAt), version: { increment: 1 } } }); if (!changed.count)
    throw new AppError(409, "VERSION_CONFLICT", "作業已更新。"); await audit(tx, actor, "ASSIGNMENT_UPDATED", id); return tx.assignment.findUniqueOrThrow({ where: { id } }); }); }
export async function enrollCourse(actor: Actor, input: unknown) { requireRole(actor, ["STUDENT"]); const { courseId } = z.object({ courseId: z.string().max(80) }).strict().parse(input); const course = await db.course.findFirst({ where: { id: courseId, active: true } }); if (!course)
    throw new AppError(404, "NOT_FOUND", "找不到此公開課程。"); return db.enrollment.upsert({ where: { userId_courseId: { userId: actor.id, courseId } }, update: {}, create: { id: `enroll-${actor.id}-${courseId}`, userId: actor.id, courseId } }); }
export async function submitAssignment(actor: Actor, input: unknown) {
    requireRole(actor, ["STUDENT"]);
    const d = z.object({ assignmentId: z.string(), text: z.string().trim().min(1).max(4000), url: linkSchema, requestKey: z.string().uuid() }).strict().parse(input);
    return db.$transaction(async (tx) => {
        const previous = await tx.submission.findUnique({ where: { userId_requestKey: { userId: actor.id, requestKey: d.requestKey } }, include: { grade: true } });
        if (previous) {
            if (previous.assignmentId !== d.assignmentId || previous.text !== d.text || previous.url !== d.url)
                throw new AppError(409, "REQUEST_CONFLICT", "重送識別碼與輸入不一致。");
            return previous;
        }
        const a = await tx.assignment.findUnique({ where: { id: d.assignmentId } });
        if (!a)
            throw new AppError(404, "NOT_FOUND", "找不到作業。");
        if (!await tx.enrollment.findUnique({ where: { userId_courseId: { userId: actor.id, courseId: a.courseId } } }))
            throw new AppError(403, "FORBIDDEN", "只能繳交自己的本站修課作業。");
        const latest = await tx.submission.findFirst({ where: { assignmentId: a.id, userId: actor.id }, orderBy: { revision: "desc" }, include: { grade: true } }), now = new Date();
        if (now > a.dueAt && (!a.allowLate || latest))
            throw new AppError(422, "DEADLINE", "已逾期；此設定不開放逾期重交。");
        if (latest?.grade && !a.allowResubmitAfterReview)
            throw new AppError(422, "REVIEWED", "已評閱版本不開放重交；原有成績與版本保留。");
        const row = await tx.submission.create({ data: { assignmentId: a.id, userId: actor.id, text: d.text, url: d.url, requestKey: d.requestKey, revision: (latest?.revision ?? 0) + 1, submittedAt: now }, include: { grade: true } });
        const teachers = await tx.teachingAssignment.findMany({ where: { courseId: a.courseId } });
        for (const t of teachers)
            await notify(tx, t.teacherId, `submission:${row.id}`, "ASSIGNMENT", `收到本站作業：${a.title}`, `/learning?course=${a.courseId}`);
        await audit(tx, actor, "SUBMISSION_CREATED", row.id);
        return row;
    });
}
export async function gradeSubmission(actor: Actor, input: unknown) { const d = z.object({ submissionId: z.string(), score: z.number().int().nonnegative(), feedback: z.string().trim().min(1).max(2000), version: z.number().int().nonnegative() }).strict().parse(input); const submission = await db.submission.findUnique({ where: { id: d.submissionId }, include: { assignment: true } }); if (!submission)
    throw new AppError(404, "NOT_FOUND", "找不到繳交紀錄。"); await teacherCourse(actor, submission.assignment.courseId); if (d.score > submission.assignment.maxScore)
    throw new AppError(422, "SCORE_RANGE", "分數不能超過作業滿分。"); return db.$transaction(async (tx) => { const current = await tx.grade.findUnique({ where: { submissionId: d.submissionId } }); if (current) {
    versionCheck(current.version, d.version);
    await tx.grade.update({ where: { id: current.id }, data: { score: d.score, feedback: d.feedback, teacherId: actor.id, version: { increment: 1 } } });
}
else {
    if (d.version !== 0)
        throw new AppError(409, "VERSION_CONFLICT", "評閱狀態已變更。");
    await tx.grade.create({ data: { submissionId: d.submissionId, teacherId: actor.id, score: d.score, feedback: d.feedback } });
} const row = await tx.grade.findUniqueOrThrow({ where: { submissionId: d.submissionId } }); await notify(tx, submission.userId, `grade:${row.id}:${row.version}`, "REVIEW", `本站作業已評閱：${submission.assignment.title}`, `/learning?course=${submission.assignment.courseId}`); await audit(tx, actor, "SUBMISSION_GRADED", row.id); return row; }); }
export async function submissionDetail(actor: Actor, id: string) { const row = await db.submission.findUnique({ where: { id }, include: { assignment: true, grade: true } }); if (!row)
    throw new AppError(404, "NOT_FOUND", "找不到紀錄。"); if (actor.role === "STUDENT")
    own(actor, row.userId);
else
    await teacherCourse(actor, row.assignment.courseId); return row; }
export function submissionState(dueAt: Date, latest: {
    submittedAt: Date;
    grade: unknown;
} | undefined, now = new Date()) { return latest ? latest.grade ? "已評閱" : latest.submittedAt > dueAt ? "逾期繳交" : "已交" : now > dueAt ? "逾期未交" : "未交"; }
export async function saveLearningResource(actor: Actor, input: unknown) {
 const d=z.object({id:z.string().optional(),version:z.number().int().positive().optional(),courseId:z.string().max(80),type:z.enum(['ANNOUNCEMENT','MATERIAL']),title:z.string().trim().min(1).max(150),content:z.string().trim().min(1).max(3000),url:linkSchema,published:z.boolean()}).strict().parse(input);
 await teacherCourse(actor,d.courseId);
 return db.$transaction(async tx=>{const fields={kind:`COURSE_${d.type}`,category:d.courseId,title:d.title,description:d.content,url:d.url,published:d.published,sourceStatus:'TEST'};if(d.id){const row=await tx.campusResource.findUnique({where:{id:d.id}});if(!row)throw new AppError(404,'NOT_FOUND','找不到本站課程內容。');if(row.category!==d.courseId||!row.kind.startsWith('COURSE_'))throw new AppError(403,'FORBIDDEN','只能修改所授課程的本站內容。');versionCheck(row.version,d.version??0);await tx.campusResource.update({where:{id:row.id},data:{...fields,version:{increment:1}}});}else await tx.campusResource.create({data:fields});await audit(tx,actor,'LOCAL_LEARNING_RESOURCE_SAVED',d.courseId);return {saved:true};});
}
export async function unenrollCourse(actor:Actor,input:unknown){requireRole(actor,['STUDENT']);const d=z.object({courseId:z.string().max(80)}).strict().parse(input);return db.$transaction(async tx=>{await tx.enrollment.deleteMany({where:{userId:actor.id,courseId:d.courseId}});await audit(tx,actor,'LOCAL_LEARNING_LIST_REMOVED',d.courseId);return {removed:true};});}
