import Link from "next/link";
import { Suspense } from "react";
import { pageActor } from "@/lib/page-auth";
import { db } from "@/lib/db";
import { Workspace, LoadingPanel } from "@/components/workspace";

const stateLabel: Record<string, string> = {
  draft: "草稿",
  submitted: "待審核",
  approved: "已核准",
  rejected: "已退回",
  cancelled: "已取消",
};

async function Dashboard() {
  const actor = await pageActor();
  const isTeacher = actor.role === "TEACHER";
  const isAdmin = actor.role === "ADMIN";

  if (isAdmin) {
    const system = actor.adminScope === "SYSTEM";
    const [userCount, courseCount, openFeedbacks, unread, pending] = await Promise.all([
      system ? db.user.count() : null,
      db.course.count({ where: { active: true } }),
      system ? db.feedback.findMany({
        where: { state: { in: ["open", "processing"] } },
        include: { user: { select: { displayName: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      }) : [],
      db.notification.count({ where: { userId: actor.id, readAt: null } }),
      system ? db.feedback.count({where:{state:{in:["open","processing"]}}}) : null,
    ]);

    const adminLinks: [string, string][] = [
      ["/admin/catalog#import", "匯入課程"],
      ["/admin/catalog#manage", "維護課程"],
      ...(system ? [["/admin/accounts","帳號權限"],["/admin","管理工作區"]] : [["/admin/students","新增或停用學生"]]) as [string,string][],
      ["/courses", "公開課程"],
      ["/notifications", "通知中心"],

    ];

    return (
      <Workspace
        title={`你好，${actor.displayName}`}
        description={system ? "管理課程、帳號與使用者回饋。" : "管理課程與學生帳號。"}
      >
        <section className="workspace-panel">
          <h2>管理摘要</h2>
          <p>
            {system && <>全站帳號 {userCount} 筆 · 待處理回饋 {pending} 則 · </>}開放課程 {courseCount} 門 · 未讀通知 {unread} 則
          </p>
          <div className="feature-links">
            {adminLinks.map(([href, title]) => (
              <Link key={href} href={href}>
                {title}
              </Link>
            ))}
          </div>
        </section>

        {system && <section className="workspace-panel">
          <h2>待處理的使用者回饋</h2>
          {openFeedbacks.map((f) => (
            <p key={f.id}>
              <Link href="/admin">
                [{f.category}] {f.title}
              </Link>{" "}
              · 提出者：{f.user.displayName} ·{" "}
              {f.createdAt.toLocaleDateString("zh-TW", {
                timeZone: "Asia/Taipei",
              })}
            </p>
          ))}
          {!openFeedbacks.length && <p>目前沒有待處理的使用者回饋。</p>}
        </section>}
      </Workspace>
    );
  }

  if (isTeacher) {
    const [pendingLeaves, ungradedSubmissions, unread] = await Promise.all([
      db.leaveReview.findMany({
        where: {
          teacherId: actor.id,
          status: "pending",
          request: { state: "submitted" },
        },
        include: {
          course: { select: { name: true } },
          request: {
            select: {
              type: true,
              startAt: true,
              endAt: true,
              user: { select: { displayName: true } },
            },
          },
        },
        orderBy: { request: { startAt: "asc" } },
      }),
      db.submission.findMany({
        where: {
          assignment: {
            course: {
              teaching: { some: { teacherId: actor.id } },
            },
          },
          grade: null,
        },
        include: {
          user: { select: { displayName: true } },
          assignment: {
            select: {
              id: true,
              title: true,
              courseId: true,
              course: { select: { name: true } },
            },
          },
        },
        orderBy: { submittedAt: "asc" },
        take: 10,
      }),
      db.notification.count({
        where: { userId: actor.id, readAt: null },
      }),
    ]);

    const teacherLinks: [string, string][] = [
      ["/courses", "公開課程"],
      ["/learning", "出題與批改作業"],
      ["/review/leave", "學生請假審核"],
      ["/notifications", "通知中心"],
      ["/profile", "個人中心"],
      ["/portal", "官方入口"],
    ];

    return (
      <Workspace
        title={`你好，${actor.displayName}`}
        description="教師教學與審核工作台，僅顯示你負責授課的課程待辦。"
      >
        <section className="workspace-panel">
          <h2>教師摘要</h2>
          <p>
            未讀通知 {unread} 則 · 待審核學生請假 {pendingLeaves.length} 筆 · 待批改作業{" "}
            {ungradedSubmissions.length} 份
          </p>
          <div className="feature-links">
            {teacherLinks.map(([href, title]) => (
              <Link key={href} href={href}>
                {title}
              </Link>
            ))}
          </div>
        </section>

        <section className="workspace-panel">
          <h2>待審核的學生請假</h2>
          {pendingLeaves.map((r) => (
            <p key={r.id}>
              <Link href="/review/leave">
                {r.course.name} · {r.request.user.displayName}（{r.request.type.replace("（本站測試）", "")}）
              </Link>{" "}
              ·{" "}
              {r.request.startAt.toLocaleDateString("zh-TW", {
                timeZone: "Asia/Taipei",
              })}
            </p>
          ))}
          {!pendingLeaves.length && <p>目前沒有待審核的學生請假。</p>}
        </section>

        <section className="workspace-panel">
          <h2>待批改的學生作業</h2>
          {ungradedSubmissions.map((s) => (
            <p key={s.id}>
              <Link href={`/learning/${s.assignment.courseId}`}>
                {s.assignment.course.name}：{s.assignment.title}
              </Link>{" "}
              · 學生：{s.user.displayName}（第 {s.revision} 版）
            </p>
          ))}
          {!ungradedSubmissions.length && <p>目前沒有尚未批改的學生作業。</p>}
        </section>
      </Workspace>
    );
  }

  // 學生視角
  const [tasks, leaves, unread, plans] = await Promise.all([
    db.assignment.findMany({
      where: { course: { enrollments: { some: { userId: actor.id } } } },
      include: {
        submissions: { where: { userId: actor.id }, take: 1 },
        course: { select: { name: true } },
      },
      orderBy: { dueAt: "asc" },
    }),
    db.leaveRequest.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.notification.count({ where: { userId: actor.id, readAt: null } }),
    db.plan.count({ where: { userId: actor.id } }),
  ]);

  const studentLinks: [string, string][] = [
    ["/courses", "公開課程"],
    ["/planner", "選課規劃"],
    ["/timetable", "方案課表"],
    ["/learning", "作業學習"],
    ["/portfolio", "學習歷程"],
    ["/leave", "本站請假"],
    ["/notifications", "通知中心"],
    ["/profile", "個人中心"],
    ["/portal", "官方入口"],
  ];

  const unsubmitted = tasks.filter((t) => !t.submissions.length);

  return (
    <Workspace
      title={`你好，${actor.displayName}`}
      description="你的本站待辦與狀態，資料僅屬於目前登入帳號。"
    >
      <section className="workspace-panel">
        <h2>個人摘要</h2>
        <p>
          方案 {plans} 份 · 未讀通知 {unread} 則 · 尚未繳交的本站作業{" "}
          {unsubmitted.length} 份
        </p>
        <div className="feature-links">
          {studentLinks.map(([href, title]) => (
            <Link key={href} href={href}>
              {title}
            </Link>
          ))}
        </div>
      </section>

      <section className="workspace-panel">
        <h2>本站作業待辦</h2>
        {unsubmitted.map((t) => (
          <p key={t.id}>
            <Link href={`/learning/${t.courseId}`}>
              {t.course.name}：{t.title}
            </Link>{" "}
            · {t.dueAt.toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}
            {t.dueAt < new Date() ? "（已逾期）" : ""}
          </p>
        ))}
        {!unsubmitted.length && <p>目前沒有未繳交的本站作業。</p>}
      </section>

      <section className="workspace-panel">
        <h2>近期本站假單</h2>
        {leaves.map((l) => (
          <p key={l.id}>
            <Link href="/leave">
              {l.type.replace("（本站測試）", "")} ·{" "}
              {stateLabel[l.state] ?? l.state} ·{" "}
              {l.startAt.toLocaleDateString("zh-TW", {
                timeZone: "Asia/Taipei",
              })}
            </Link>
          </p>
        ))}
        {!leaves.length && <p>尚無本站假單。</p>}
      </section>
    </Workspace>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingPanel />}>
      <Dashboard />
    </Suspense>
  );
}