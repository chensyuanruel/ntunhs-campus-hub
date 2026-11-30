import { createHash } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { parseWeeks } from "./course-time";
const calendar = "https://reg-acad.ntunhs.edu.tw/var/file/39/1039/img/1325/115-calendar.pdf";
export async function canonicalCourses(db: PrismaClient) {
    const run = await db.publicCourseImport.findFirst({ where: { term: "1151" }, orderBy: { verifiedAt: "desc" } });
    if (!run)
        throw new Error("尚未匯入1151公開快照");
    const records = await db.publicCourse.findMany({ where: { importId: run.id }, orderBy: { code: "asc" } });
    const sourceMeetings = await db.publicCourseMeeting.findMany({ where: { course: { importId: run.id } } });
    const grouped = new Map<string, typeof sourceMeetings>();
    for (const m of sourceMeetings)
        grouped.set(m.courseId, [...(grouped.get(m.courseId) ?? []), m]);
    return db.$transaction(async (tx) => {
        const fakeIds = (await tx.course.findMany({ where: { OR: [{ id: { startsWith: "p2-" } }, { id: { in: ["demo-course-a", "demo-course-b"] } }] }, select: { id: true } })).map(c => c.id);
        if (fakeIds.length) {
            const affected = await tx.plan.findMany({ where: { items: { some: { courseId: { in: fakeIds } } } }, select: { id: true } });
            for (const p of affected)
                await tx.plan.update({ where: { id: p.id }, data: { archivedReason: "原虛構課程已依使用者指示刪除，方案名稱與紀錄保留；請建立校方學期的新方案。", status: "draft", version: { increment: 1 } } });
            await tx.planItem.deleteMany({ where: { courseId: { in: fakeIds } } });
            await tx.courseFavorite.deleteMany({ where: { courseId: { in: fakeIds } } });
            await tx.completedCourse.deleteMany({ where: { courseId: { in: fakeIds } } });
            await tx.enrollment.deleteMany({ where: { courseId: { in: fakeIds } } });
            await tx.teachingAssignment.deleteMany({ where: { courseId: { in: fakeIds } } });
            await tx.course.deleteMany({ where: { id: { in: fakeIds } } });
        }
        await tx.term.updateMany({ where: { id: { startsWith: "demo-" } }, data: { active: false } });
        for (const t of [{ id: "ntunhs-1151", name: "115學年度上學期", startAt: new Date("2026-09-07T00:00:00+08:00"), endAt: new Date("2027-01-09T23:59:59+08:00"), weekStartAt: new Date("2026-09-06T00:00:00+08:00"), excludedDatesJson: JSON.stringify(["2026-09-25", "2026-09-28", "2026-10-09", "2026-10-10", "2026-10-26", "2026-12-25", "2026-12-31", "2027-01-01"]) }, { id: "ntunhs-1152", name: "115學年度下學期（課程尚未匯入）", startAt: new Date("2027-02-15T00:00:00+08:00"), endAt: new Date("2027-06-19T23:59:59+08:00"), weekStartAt: new Date("2027-02-14T00:00:00+08:00"), excludedDatesJson: JSON.stringify(["2027-03-01", "2027-04-04", "2027-04-05", "2027-04-06", "2027-04-30", "2027-05-01", "2027-06-09"]) }])
            await tx.term.upsert({ where: { id: t.id }, update: {}, create: { ...t, calendarSourceUrl: calendar } });
        const departments = [...new Set(records.map(c => c.department))];
        for (const name of departments) {
            const id = "ntunhs-" + createHash("sha256").update(name).digest("hex").slice(0, 16);
            await tx.department.upsert({ where: { id }, update: {}, create: { id, name } });
        }
        const existing = new Map((await tx.course.findMany({ where: { termId: "ntunhs-1151" } })).map(c => [c.id, c]));
        let inserted = 0, updated = 0;
        const createRows = [], meetingRows = [];
        for (const c of records) {
            const id = `ntunhs-${c.term}-${c.code}`, weeks = parseWeeks(c.weeksText), meetings = grouped.get(c.id) ?? [];
            const mapped = meetings.flatMap((m, index) => { const periods = JSON.parse(m.periodsJson) as {
                startMinute: number;
                endMinute: number;
            }[]; if (!m.weekday || !periods.length || !weeks)
                return []; return [{ id: `${id}-${index}`, courseId: id, weekday: m.weekday, startMinute: Math.min(...periods.map(p => p.startMinute)), endMinute: Math.max(...periods.map(p => p.endMinute)), campus: "來源未列校區", room: m.room || "來源未列教室", weeksJson: JSON.stringify(weeks), periodsJson: m.periodsJson }]; });
            const fields = { code: c.code, name: c.name, departmentId: "ntunhs-" + createHash("sha256").update(c.department).digest("hex").slice(0, 16), termId: "ntunhs-1151", credits: c.credits ?? 0, grade: Number(c.grade) || 0, className: c.className, required: c.courseType.includes("必修") || c.courseType === "必選", capacity: null, selectedCount: c.publishedCount, language: "來源未單列，請參考校方備註", description: c.notes, prerequisiteText: "校方選課限制請見來源備註；本站不推定你已具備正式選課資格。", sourceKind: "PUBLIC", sourceSnapshotId: c.id, sourceTeachers: c.teachers, sourceWeeks: c.weeksText, sourceUrl: run.sourceUrl, sourceCheckedAt: run.verifiedAt, subjectCode: c.subjectCode, active: true, scheduleVerified: weeks !== null && mapped.length === meetings.length && c.credits !== null };
            const old = existing.get(id);
            if (!old) {
                createRows.push({ id, ...fields });
                meetingRows.push(...mapped);
                inserted++;
            }
            else if (old.sourceSnapshotId !== c.id) {
                await tx.course.update({ where: { id }, data: { ...fields, version: { increment: 1 } } });
                await tx.courseMeeting.deleteMany({ where: { courseId: id } });
                if (mapped.length)
                    await tx.courseMeeting.createMany({ data: mapped });
                await tx.plan.updateMany({ where: { items: { some: { courseId: id } } }, data: { status: "draft", version: { increment: 1 } } });
                updated++;
            }
        }
        for (let i = 0; i < createRows.length; i += 100)
            await tx.course.createMany({ data: createRows.slice(i, i + 100) });
        for (let i = 0; i < meetingRows.length; i += 100)
            await tx.courseMeeting.createMany({ data: meetingRows.slice(i, i + 100) });
        const live = new Set(records.map(c => `ntunhs-${c.term}-${c.code}`));
        const retired = [...existing.keys()].filter(id => !live.has(id));
        for (let i = 0; i < retired.length; i += 100)
            await tx.course.updateMany({ where: { id: { in: retired.slice(i, i + 100) } }, data: { active: false } });
        await tx.department.deleteMany({ where: { id: { startsWith: "demo-" }, courses: { none: {} } } });
        return { removed: fakeIds.length, inserted, updated, total: records.length };
    }, { timeout: 120000 });
}
