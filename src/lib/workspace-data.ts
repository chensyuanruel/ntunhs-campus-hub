import { db } from './db';
import { AppError, requireRole, type Actor } from './security';
import { courseInclude } from './catalog';
import { leaveOutcome } from './leave-actions';
import { submissionState } from './learning-actions';

export const resourceKinds: Record<string, string> = {
  announcements: 'ANNOUNCEMENT',
  portal: 'PORTAL',
  map: 'MAP',
  library: 'LIBRARY',
  life: 'LIFE',
};

export async function workspaceData(view: string, actor: Actor) {
  if (Object.hasOwn(resourceKinds, view))
    return {
      resources: await db.campusResource.findMany({
        where: { kind: resourceKinds[view], published: true },
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
      }),
      favorites: (
        await db.favorite.findMany({
          where: { userId: actor.id, resource: { published: true } },
          select: { resourceId: true },
        })
      ).map((r) => r.resourceId),
    };

  if (view === 'learning') {
    requireRole(actor, ['STUDENT', 'TEACHER']);
    const courses = await db.course.findMany({
      where:
        actor.role === 'STUDENT'
          ? { enrollments: { some: { userId: actor.id } } }
          : { teaching: { some: { teacherId: actor.id } } },
      include: {
        ...courseInclude,
        assignments: {
          orderBy: { dueAt: 'asc' },
          include: {
            submissions: {
              where: actor.role === 'STUDENT' ? { userId: actor.id } : {},
              orderBy: { revision: 'desc' },
              include: { grade: true, user: { select: { displayName: true } } },
            },
          },
        },
      },
    });
    const allowed = new Set(courses.map((c) => c.id));
    const learningResources = (
      await db.campusResource.findMany({
        where: {
          kind: { in: ['COURSE_ANNOUNCEMENT', 'COURSE_MATERIAL'] },
          ...(actor.role === 'STUDENT' ? { published: true } : {}),
        },
        orderBy: { createdAt: 'desc' },
      })
    ).filter((r) => allowed.has(r.category));
    return {
      learningResources,
      learningCourses: courses.map((c) => ({
        ...c,
        assignments: c.assignments.map((a) => ({
          ...a,
          state: submissionState(a.dueAt, a.submissions[0]),
        })),
      })),
    };
  }

  if (view === 'portfolio') {
    requireRole(actor, ['STUDENT']);
    const [entries, completed, prefs] = await Promise.all([
      db.portfolioEntry.findMany({
        where: { userId: actor.id },
        include: { course: { select: { name: true } } },
        orderBy: { date: 'desc' },
      }),
      db.completedCourse.findMany({
        where: { userId: actor.id, passed: true, recognized: true },
        include: { course: true },
      }),
      db.userPreference.findUnique({ where: { userId: actor.id } }),
    ]);
    const unique = new Map<string, number>();
    for (const row of completed)
      unique.set(
        row.recognitionKey || row.course.subjectCode || row.courseId,
        Math.max(
          unique.get(row.recognitionKey || row.course.subjectCode || row.courseId) ?? 0,
          row.course.credits,
        ),
      );
    return {
      entries,
      earned: [...unique.values()].reduce((a, b) => a + b, 0),
      target: prefs?.graduationTarget ?? 128,
      portfolioCourses: await db.course.findMany({
        where: { enrollments: { some: { userId: actor.id } } },
        select: { id: true, name: true },
      }),
    };
  }

  if (view === 'leave') {
    requireRole(actor, ['STUDENT']);
    const requests = await db.leaveRequest.findMany({
      where: { userId: actor.id },
      include: {
        reviews: {
          include: {
            course: { select: { name: true } },
            teacher: { select: { displayName: true } },
          },
        },
        timeline: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      requests: requests.map((r) => ({ ...r, outcome: leaveOutcome(r.state, r.reviews) })),
    };
  }

  if (view === 'review-leave') {
    requireRole(actor, ['TEACHER']);
    return {
      reviews: await db.leaveReview.findMany({
        where: {
          teacherId: actor.id,
          course: { teaching: { some: { teacherId: actor.id } } },
        },
        include: {
          course: { select: { name: true } },
          request: { include: { user: { select: { displayName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    };
  }

  if (view === 'reservations')
    return {
      venues: await db.venue.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
      reservations: await db.reservation.findMany({
        where: { userId: actor.id },
        include: { venue: true },
        orderBy: { startAt: 'desc' },
      }),
      busy: await db.reservation.findMany({
        where: { state: 'active', endAt: { gt: new Date() } },
        select: { venueId: true, startAt: true, endAt: true },
        orderBy: { startAt: 'asc' },
      }),
    };

  if (view === 'feedback')
    return {
      feedbacks: await db.feedback.findMany({
        where: { userId: actor.id },
        include: { replies: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
    };

  if (view === 'notifications')
    return {
      notificationTotal: await db.notification.count({ where: { userId: actor.id } }),
      notifications: await db.notification.findMany({
        where: { userId: actor.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      }),
    };

  if (view === 'calendar') {
    const [events, assignments, reservations] = await Promise.all([
      db.event.findMany({
        where: { OR: [{ userId: actor.id }, { userId: null }] },
        orderBy: { startAt: 'asc' },
      }),
      db.assignment.findMany({
        where: {
          course: {
            OR: [
              { enrollments: { some: { userId: actor.id } } },
              { teaching: { some: { teacherId: actor.id } } },
            ],
          },
        },
        include: { course: { select: { name: true } } },
      }),
      db.reservation.findMany({
        where: { userId: actor.id, state: 'active' },
        include: { venue: true },
      }),
    ]);
    return { events, assignments, reservations };
  }

  if (view === 'preferences')
    return {
      preference: await db.userPreference.upsert({
        where: { userId: actor.id },
        update: {},
        create: { userId: actor.id },
      }),
      plans: await db.plan.findMany({
        where: { userId: actor.id },
        select: { id: true, name: true },
      }),
    };

  if (view === 'sync')
    return {
      jobs: await db.syncJob.findMany({
        where: { userId: actor.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      }),
    };

  if (view === 'admin') {
    requireRole(actor, ['ADMIN']);
    const [
      users,
      resources,
      venues,
      feedbacks,
      jobs,
      audits,
      rawCourses,
      pendingReviews,
      terms,
      departments,
      recentMeetings,
    ] = await Promise.all([
      db.user.findMany({
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          active: true,
          version: true,
          isDemo: true,
        },
        orderBy: { username: 'asc' },
      }),
      db.campusResource.findMany({ orderBy: { createdAt: 'desc' } }),
      db.venue.findMany(),
      db.feedback.findMany({
        include: { replies: true, user: { select: { displayName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      db.syncJob.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50 }),
      db.auditLog.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50 }),
      db.course.findMany({
        select: {
          id: true,
          name: true,
          code: true,
          termId: true,
          departmentId: true,
          credits: true,
          grade: true,
          className: true,
          required: true,
          sourceKind: true,
          sourceTeachers: true,
          description: true,
          active: true,
          adminNote: true,
          version: true,
        },
        orderBy: [{ sourceKind: 'asc' }, { code: 'asc' }],
      }),
      db.leaveReview.findMany({
        where: { status: 'pending', request: { state: 'submitted' } },
        include: {
          course: { select: { name: true, teaching: { select: { teacherId: true } } } },
          teacher: { select: { displayName: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      db.term.findMany({
        select: { id: true, name: true, active: true },
        orderBy: { startAt: 'desc' },
      }),
      db.department.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      db.courseMeeting.findMany({
        select: {
          courseId: true,
          weekday: true,
          startMinute: true,
          endMinute: true,
          room: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
    ]);

    const termMap = new Map(terms.map((t) => [t.id, t.name]));
    const deptMap = new Map(departments.map((d) => [d.id, d.name]));
    const meetingMap = new Map<string, { weekday: number; startMinute: number; endMinute: number; room: string }[]>();
    for (const m of recentMeetings) {
      if (!meetingMap.has(m.courseId)) {
        meetingMap.set(m.courseId, [
          { weekday: m.weekday, startMinute: m.startMinute, endMinute: m.endMinute, room: m.room },
        ]);
      }
    }

    const courses = rawCourses.map((c) => ({
      ...c,
      term: { name: termMap.get(c.termId) ?? c.termId },
      department: { name: deptMap.get(c.departmentId) ?? '—' },
      meetings: meetingMap.get(c.id) ?? [],
    }));

    return {
      users,
      pendingReviews,
      auditTotal: await db.auditLog.count(),
      jobTotal: await db.syncJob.count(),
      resources: resources.filter((r) => !r.kind.startsWith('COURSE_')),
      venues,
      feedbacks,
      jobs,
      audits,
      adminCourses: courses,
      adminTerms: terms,
      adminDepartments: departments,
    };
  }

  throw new AppError(404, 'NOT_FOUND', '找不到這個工作區。');
}

export async function exportPersonal(actor: Actor) {
  const [
    profile,
    portfolios,
    plans,
    submissions,
    leaves,
    events,
    reservations,
    feedbacks,
    preference,
  ] = await Promise.all([
    db.user.findUnique({
      where: { id: actor.id },
      select: { displayName: true, username: true, privateNote: true },
    }),
    db.portfolioEntry.findMany({ where: { userId: actor.id } }),
    db.plan.findMany({ where: { userId: actor.id }, include: { items: true } }),
    db.submission.findMany({ where: { userId: actor.id }, include: { grade: true } }),
    db.leaveRequest.findMany({
      where: { userId: actor.id },
      include: { reviews: true, timeline: true },
    }),
    db.event.findMany({ where: { userId: actor.id } }),
    db.reservation.findMany({ where: { userId: actor.id } }),
    db.feedback.findMany({ where: { userId: actor.id }, include: { replies: true } }),
    db.userPreference.findUnique({ where: { userId: actor.id } }),
  ]);
  return {
    notice: '僅本站資料，不含學校帳密與學籍資料。',
    profile,
    portfolios,
    plans,
    submissions,
    leaves,
    events,
    reservations,
    feedbacks,
    preference,
  };
}