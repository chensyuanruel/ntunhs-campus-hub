import { pendingReviewGuard } from './review-management';
import { z } from 'zod';
import { compare, hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { db } from './db';
import { AppError, requireRole, effectiveAdminWhere, demoAllowed, type Actor } from './security';
import { audit, versionCheck } from './action-support';

export async function userSave(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const d = z
    .object({
      id: z.string(),
      version: z.number().int().positive(),
      role: z.enum(['STUDENT', 'TEACHER', 'ADMIN']),
      active: z.boolean(),
    })
    .strict()
    .parse(input);
  return db.$transaction(async (tx) => {
    const row = await tx.user.findUniqueOrThrow({ where: { id: d.id } });
    versionCheck(row.version, d.version);
    if (row.role === 'TEACHER' && (!d.active || d.role !== 'TEACHER'))
      await pendingReviewGuard(tx, row.id);
    if (
      row.role === 'ADMIN' &&
      row.active &&
      (!row.isDemo || demoAllowed()) &&
      (!d.active || d.role !== 'ADMIN') &&
      (await tx.user.count({ where: effectiveAdminWhere() })) <= 1
    )
      throw new AppError(422, 'LAST_ADMIN', '不能停用或降級最後一位有效管理員。');
    await tx.user.update({
      where: { id: row.id },
      data: { role: d.role, active: d.active, version: { increment: 1 } },
    });
    if (!d.active || d.role !== row.role)
      await tx.session.deleteMany({ where: { userId: row.id } });
    await audit(tx, actor, 'USER_ROLE_OR_STATUS_CHANGED', row.id);
    return { saved: true, signedOut: row.id === actor.id && (!d.active || d.role !== row.role) };
  });
}

export async function passwordChange(actor: Actor, input: unknown) {
  const d = z
    .object({
      currentPassword: z.string().max(128),
      newPassword: z
        .string()
        .min(12)
        .max(72)
        .refine((value) => Buffer.byteLength(value) <= 72),
    })
    .strict()
    .parse(input);
  const row = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (row.isDemo)
    throw new AppError(422, 'DEMO_ACCOUNT', '示範帳號不使用密碼，請由管理員建立獨立本站帳號。');
  if (!row.passwordHash || !(await compare(d.currentPassword, row.passwordHash)))
    throw new AppError(403, 'INVALID_PASSWORD', '目前本站密碼不正確。');
  const passwordHash = await hash(d.newPassword, 12);
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.id },
      data: { passwordHash, version: { increment: 1 } },
    });
    await tx.session.deleteMany({ where: { userId: actor.id } });
    await audit(tx, actor, 'PASSWORD_CHANGED', actor.id);
  });
  return { saved: true, signedOut: true };
}

export async function accountCreate(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const d = z
    .object({
      username: z.string().regex(/^[a-z0-9-]{3,40}$/),
      displayName: z.string().trim().min(1).max(60),
      role: z.enum(['STUDENT', 'TEACHER', 'ADMIN']),
      password: z
        .string()
        .min(12)
        .max(72)
        .refine((value) => Buffer.byteLength(value) <= 72),
    })
    .strict()
    .parse(input);
  const passwordHash = await hash(d.password, 12);
  return db.$transaction(async (tx) => {
    if (await tx.user.findUnique({ where: { username: d.username } }))
      throw new AppError(409, 'USERNAME_TAKEN', '本站帳號名稱已使用。');
    const u = await tx.user.create({
      data: {
        id: randomBytes(16).toString('hex'),
        username: d.username,
        displayName: d.displayName,
        role: d.role,
        passwordHash,
        isDemo: false,
      },
    });
    await tx.userPreference.create({ data: { userId: u.id } });
    await audit(tx, actor, 'ACCOUNT_CREATED', u.id);
    return { id: u.id };
  });
}

export async function courseAdmin(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const d = z
    .object({
      id: z.string(),
      version: z.number().positive(),
      active: z.boolean(),
      adminNote: z.string().max(1000),
      name: z.string().trim().min(1).max(150).optional(),
      credits: z.number().min(0).max(20).optional(),
      grade: z.number().int().min(1).max(7).optional(),
      className: z.string().trim().min(1).max(80).optional(),
      required: z.boolean().optional(),
      sourceTeachers: z.string().trim().max(200).optional(),
      description: z.string().max(3000).optional(),
      weekday: z.number().int().min(0).max(7).optional(),
      startMinute: z.number().int().min(0).max(1439).optional(),
      endMinute: z.number().int().min(1).max(1440).optional(),
      room: z.string().trim().max(100).optional(),
    })
    .strict()
    .parse(input);

  return db.$transaction(async (tx) => {
    const row = await tx.course.findUniqueOrThrow({ where: { id: d.id } });
    versionCheck(row.version, d.version);

    const updateData: Record<string, unknown> = {
      active: d.active,
      adminNote: d.adminNote,
      version: { increment: 1 },
    };
    if (d.name !== undefined) updateData.name = d.name;
    if (d.credits !== undefined) updateData.credits = d.credits;
    if (d.grade !== undefined) updateData.grade = d.grade;
    if (d.className !== undefined) updateData.className = d.className;
    if (d.required !== undefined) updateData.required = d.required;
    if (d.sourceTeachers !== undefined) updateData.sourceTeachers = d.sourceTeachers;
    if (d.description !== undefined) updateData.description = d.description;

    await tx.course.update({ where: { id: row.id }, data: updateData });

    if (d.weekday !== undefined) {
      await tx.courseMeeting.deleteMany({ where: { courseId: row.id } });
      if (d.weekday >= 1 && d.weekday <= 7) {
        const startMin = d.startMinute ?? 490;
        const endMin = Math.max(startMin + 10, d.endMinute ?? 600);
        await tx.courseMeeting.create({
          data: {
            id: randomBytes(16).toString('hex'),
            courseId: row.id,
            weekday: d.weekday,
            startMinute: startMin,
            endMinute: endMin,
            campus: '校本部（本站設定）',
            room: d.room || '未指定教室',
            weeksJson: JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]),
            periodsJson: JSON.stringify([]),
          },
        });
      }
    }

    await audit(tx, actor, 'COURSE_MAINTAINED', row.id);
    return { saved: true };
  });
}

export async function courseCreate(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const d = z
    .object({
      termId: z.string().min(1),
      departmentId: z.string().min(1),
      code: z.string().trim().min(1).max(60),
      name: z.string().trim().min(1).max(150),
      credits: z.number().min(0).max(20),
      grade: z.number().int().min(1).max(7).default(1),
      className: z.string().trim().min(1).max(80).default('本站自建班'),
      required: z.boolean().default(false),
      sourceTeachers: z.string().trim().max(200).default(''),
      description: z.string().max(3000).default('本站自建／模擬課程，非校方正式資料。'),
      weekday: z.number().int().min(0).max(7).default(0),
      startMinute: z.number().int().min(0).max(1439).default(490),
      endMinute: z.number().int().min(1).max(1440).default(600),
      room: z.string().trim().max(100).default(''),
    })
    .strict()
    .parse(input);

  return db.$transaction(async (tx) => {
    const [term, dept] = await Promise.all([
      tx.term.findUnique({ where: { id: d.termId } }),
      tx.department.findUnique({ where: { id: d.departmentId } }),
    ]);
    if (!term || !dept) {
      throw new AppError(422, 'INVALID_TERM_OR_DEPT', '請選擇有效的學期與開課系所。');
    }
    const existing = await tx.course.findUnique({
      where: { termId_code: { termId: d.termId, code: d.code } },
    });
    if (existing) {
      throw new AppError(409, 'DUPLICATE_COURSE_CODE', `該學期已存在課號「${d.code}」，請改用其他課號或直接編輯原課程。`);
    }

    const courseId = `custom-${d.termId}-${d.code}-${randomBytes(4).toString('hex')}`;
    await tx.course.create({
      data: {
        id: courseId,
        termId: d.termId,
        departmentId: d.departmentId,
        code: d.code,
        subjectCode: d.code,
        name: d.name,
        credits: d.credits,
        grade: d.grade,
        className: d.className,
        required: d.required,
        sourceKind: 'CUSTOM',
        sourceTeachers: d.sourceTeachers,
        description: d.description || '本站自建／模擬課程，非校方正式資料。',
        active: true,
        adminNote: '管理員手動新增之本站模擬課程',
      },
    });

    if (d.weekday >= 1 && d.weekday <= 7) {
      const endMin = Math.max(d.startMinute + 10, d.endMinute);
      await tx.courseMeeting.create({
        data: {
          id: randomBytes(16).toString('hex'),
          courseId,
          weekday: d.weekday,
          startMinute: d.startMinute,
          endMinute: endMin,
          campus: '校本部（本站設定）',
          room: d.room || '未指定教室',
          weeksJson: JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]),
          periodsJson: JSON.stringify([]),
        },
      });
    }

    await audit(tx, actor, 'CUSTOM_COURSE_CREATED', courseId);
    return { id: courseId, saved: true };
  });
}

export async function courseImport(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const itemSchema = z.object({
    termId: z.string().trim().min(1),
    code: z.string().trim().min(1).max(60),
    name: z.string().trim().min(1).max(150),
    departmentName: z.string().trim().min(1).max(100).default('資訊管理系'),
    credits: z.number().min(0).max(20).default(2),
    grade: z.number().int().min(1).max(7).default(1),
    className: z.string().trim().min(1).max(80).default('匯入班別'),
    required: z.boolean().default(false),
    teachers: z.string().trim().max(200).default(''),
    weekday: z.number().int().min(0).max(7).default(0),
    startMinute: z.number().int().min(0).max(1439).default(490),
    endMinute: z.number().int().min(1).max(1440).default(600),
    room: z.string().trim().max(100).default(''),
  });

  const d = z
    .object({
      rows: z.array(itemSchema).min(1).max(200),
    })
    .strict()
    .parse(input);

  return db.$transaction(async (tx) => {
    const terms = await tx.term.findMany();
    const termMap = new Map<string, string>();
    for (const t of terms) {
      termMap.set(t.id, t.id);
      termMap.set(t.name, t.id);
    }
    const defaultTermId = terms[0]?.id;
    if (!defaultTermId) {
      throw new AppError(422, 'NO_TERM', '系統尚無可用學期資料，無法匯入課程。');
    }

    let created = 0;
    let updated = 0;

    for (const row of d.rows) {
      const resolvedTermId = termMap.get(row.termId) ?? defaultTermId;
      let dept = await tx.department.findUnique({ where: { name: row.departmentName } });
      if (!dept) {
        dept = await tx.department.create({
          data: {
            id: `dept-${randomBytes(6).toString('hex')}`,
            name: row.departmentName,
          },
        });
      }

      const existing = await tx.course.findUnique({
        where: { termId_code: { termId: resolvedTermId, code: row.code } },
      });

      let targetCourseId: string;
      if (existing) {
        targetCourseId = existing.id;
        await tx.course.update({
          where: { id: existing.id },
          data: {
            name: row.name,
            departmentId: dept.id,
            credits: row.credits,
            grade: row.grade,
            className: row.className,
            required: row.required,
            sourceTeachers: row.teachers || existing.sourceTeachers,
            active: true,
            version: { increment: 1 },
          },
        });
        updated += 1;
      } else {
        targetCourseId = `import-${resolvedTermId}-${row.code}-${randomBytes(4).toString('hex')}`;
        await tx.course.create({
          data: {
            id: targetCourseId,
            termId: resolvedTermId,
            departmentId: dept.id,
            code: row.code,
            subjectCode: row.code,
            name: row.name,
            credits: row.credits,
            grade: row.grade,
            className: row.className,
            required: row.required,
            sourceKind: 'IMPORTED',
            sourceTeachers: row.teachers,
            description: '管理端批次匯入之本站模擬課程，非校方正式資料。',
            active: true,
            adminNote: '由 P10 課程匯入批次建立',
          },
        });
        created += 1;
      }

      if (row.weekday >= 1 && row.weekday <= 7) {
        await tx.courseMeeting.deleteMany({ where: { courseId: targetCourseId } });
        await tx.courseMeeting.create({
          data: {
            id: randomBytes(16).toString('hex'),
            courseId: targetCourseId,
            weekday: row.weekday,
            startMinute: row.startMinute,
            endMinute: Math.max(row.startMinute + 10, row.endMinute),
            campus: '校本部（匯入設定）',
            room: row.room || '未指定教室',
            weeksJson: JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]),
            periodsJson: JSON.stringify([]),
          },
        });
      }
    }

    const batchCode = `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(2).toString('hex').toUpperCase()}`;
    await audit(tx, actor, 'COURSE_BATCH_IMPORTED', `${batchCode} (新增${created}/更新${updated})`);
    return { batchCode, created, updated, total: d.rows.length };
  });
}

export async function assignTeacher(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const d = z
    .object({ teacherId: z.string(), courseId: z.string(), assigned: z.boolean() })
    .strict()
    .parse(input);
  if (
    !(await db.user.findFirst({ where: { id: d.teacherId, role: 'TEACHER', active: true } })) ||
    !(await db.course.findFirst({ where: { id: d.courseId, active: true } }))
  )
    throw new AppError(422, 'INVALID_ASSIGNMENT', '請選擇有效教師與課程。');
  return db.$transaction(async (tx) => {
    if (d.assigned)
      await tx.teachingAssignment.upsert({
        where: { teacherId_courseId: { teacherId: d.teacherId, courseId: d.courseId } },
        update: {},
        create: {
          id: randomBytes(16).toString('hex'),
          teacherId: d.teacherId,
          courseId: d.courseId,
        },
      });
    else {
      await pendingReviewGuard(tx, d.teacherId, d.courseId);
      await tx.teachingAssignment.deleteMany({
        where: { teacherId: d.teacherId, courseId: d.courseId },
      });
    }
    await audit(tx, actor, 'LOCAL_TEACHER_ASSIGNMENT', d.courseId);
    return { saved: true };
  });
}

export async function deleteSelf(actor: Actor, input: unknown) {
  const d = z
    .object({
      confirmation: z.literal('刪除我的本站資料'),
      password: z.string().max(128),
    })
    .strict()
    .parse(input);
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (user.isDemo)
    throw new AppError(422, 'SHARED_DEMO', '共用示範帳號不能自助刪除，請建立獨立帳號。');
  if (!user.passwordHash || !(await compare(d.password, user.passwordHash)))
    throw new AppError(403, 'INVALID_PASSWORD', '請輸入正確的本站密碼。');
  await db.$transaction(async (tx) => {
    if (user.role === 'TEACHER') await pendingReviewGuard(tx, user.id);
    if (
      user.role === 'ADMIN' &&
      user.active &&
      (!user.isDemo || demoAllowed()) &&
      (await tx.user.count({ where: effectiveAdminWhere() })) <= 1
    )
      throw new AppError(422, 'LAST_ADMIN', '最後一位有效管理員不能刪除。');
    await tx.session.deleteMany({ where: { userId: actor.id } });
    await tx.portfolioEntry.deleteMany({ where: { userId: actor.id } });
    await tx.plan.deleteMany({ where: { userId: actor.id } });
    await tx.event.deleteMany({ where: { userId: actor.id } });
    await tx.favorite.deleteMany({ where: { userId: actor.id } });
    await tx.courseFavorite.deleteMany({ where: { userId: actor.id } });
    await tx.notification.deleteMany({ where: { userId: actor.id } });
    await tx.userPreference.deleteMany({ where: { userId: actor.id } });
    await tx.submission.updateMany({
      where: { userId: actor.id },
      data: { text: '帳號已刪除，內容移除', url: '' },
    });
    await tx.leaveRequest.updateMany({
      where: { userId: actor.id },
      data: { reason: '帳號已刪除，內容移除', proofNote: '' },
    });
    await tx.feedback.updateMany({
      where: { userId: actor.id },
      data: { title: '已刪除', content: '帳號已刪除，內容移除' },
    });
    await tx.reservation.updateMany({
      where: { userId: actor.id },
      data: { state: 'cancelled', title: '帳號已刪除' },
    });
    await tx.grade.updateMany({
      where: { submission: { userId: actor.id } },
      data: { feedback: '帳號已刪除，評語移除' },
    });
    await tx.leaveTimeline.updateMany({ where: { request: { userId: actor.id } }, data: { note: '' } });
    await tx.feedbackReply.updateMany({
      where: { feedback: { userId: actor.id } },
      data: { content: '帳號已刪除，回覆內容移除' },
    });
    await tx.syncJob.deleteMany({ where: { userId: actor.id } });
    await tx.user.update({
      where: { id: actor.id },
      data: {
        active: false,
        deletedAt: new Date(),
        username: `deleted-${randomBytes(10).toString('hex')}`,
        displayName: '已刪除的本站使用者',
        privateNote: '',
        passwordHash: null,
        version: { increment: 1 },
      },
    });
    await audit(tx, actor, 'ACCOUNT_ANONYMIZED', actor.id);
  });
  return { deleted: true, signedOut: true };
}

export async function completedSave(actor: Actor, input: unknown) {
  requireRole(actor, ['ADMIN']);
  const d = z
    .object({
      userId: z.string(),
      courseId: z.string(),
      score: z.number().int().min(0).max(100),
      passed: z.boolean(),
      recognized: z.boolean(),
      recognitionKey: z.string().trim().max(80),
    })
    .strict()
    .parse(input);
  const course = await db.course.findUnique({ where: { id: d.courseId } });
  if (!course || !(await db.user.findFirst({ where: { id: d.userId, role: 'STUDENT', active: true } })))
    throw new AppError(422, 'INVALID_RECORD', '請選擇有效學生與公開課程。');
  return db.$transaction(async (tx) => {
    await tx.completedCourse.upsert({
      where: { userId_courseId: { userId: d.userId, courseId: d.courseId } },
      create: { ...d, recognitionKey: d.recognitionKey || course.subjectCode || course.id },
      update: { ...d, recognitionKey: d.recognitionKey || course.subjectCode || course.id },
    });
    await audit(tx, actor, 'LOCAL_COMPLETED_COURSE_UPDATED', d.userId);
    return { saved: true };
  });
}