import { EnrollButton } from "@/components/enroll-button";
import { CourseRoomTrigger } from "@/components/course-map-library-modal";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { courseInclude } from "@/lib/catalog";
import { currentActor } from "@/lib/http";
import { AppError } from "@/lib/security";
import { readRules } from "@/lib/plans";
import { clock, weekNames } from "@/lib/planner-rules";
import { Workspace, LoadingPanel } from "@/components/workspace";
import { CourseActions } from "@/components/planner-client";

async function Course({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const course = await db.course.findFirst({
    where: { id, active: true },
    include: courseInclude,
  });
  if (!course) notFound();

  let actor = null;
  try {
    actor = await currentActor();
  } catch (e) {
    if (!(e instanceof AppError && e.status === 401)) throw e;
  }

  const rules = await readRules();
  const [plans, favorite] = actor
    ? await Promise.all([
        actor.role === "STUDENT"
          ? db.plan.findMany({
              where: { userId: actor.id, termId: course.termId, status: "draft" },
              select: { id: true, name: true, version: true },
              orderBy: { createdAt: "desc" },
            })
          : [],
        db.courseFavorite.findUnique({
          where: { userId_courseId: { userId: actor.id, courseId: id } },
        }),
      ])
    : [[], null];

  return (
    <Workspace
      title={course.name}
      description="校方公開課程快照；實際選課資格與異動請以校方系統為準。"
    >
      <Link className="back-link" href="/courses">
        ← 返回課程查詢
      </Link>
      <section className="workspace-panel">
        <span className="course-code">{course.code}</span>
        <dl className="course-facts">
          {[
            ["學期", course.term.name],
            ["系所", course.department.name],
            ["年級與班別", `${course.grade} 年級 · ${course.className}`],
            ["類型", course.required ? "必修" : "選修"],
            ["學分", `${course.credits}`],
            ["教師", course.sourceTeachers || "來源未列教師"],
            ["授課語言", course.language],
            [
              "公開人數／容量",
              `${course.selectedCount ?? "未列"}／${course.capacity ?? "來源未公布"}`,
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <h2>上課時段與教室地圖（台北時間）</h2>
        {course.meetings.length ? (
          course.meetings.map((m) => (
            <CourseRoomTrigger
              key={m.id}
              courseName={course.name}
              departmentName={course.department.name}
              teachers={course.sourceTeachers || ""}
              campus={m.campus}
              room={m.room}
              timeLabel={`星期${weekNames[m.weekday % 7]} ${clock(m.startMinute)}–${clock(m.endMinute)}`}
            />
          ))
        ) : (
          <p>尚未排定時間，無法檢查衝堂。</p>
        )}

        <h2>課程簡介</h2>
        <p>{course.description}</p>
        <p>
          上課週次：{course.sourceWeeks} · 公開快照更新：
          {course.sourceCheckedAt?.toLocaleDateString("zh-TW", {
            timeZone: "Asia/Taipei",
          })}
        </p>
        <a href={course.sourceUrl} target="_blank" rel="noopener noreferrer">
          校方公開課程來源（離站）
        </a>

        <h2>選課限制說明</h2>
        <p>{course.prerequisiteText}</p>
      </section>

      <section className="workspace-panel">
        <h2>收藏與選課方案</h2>
        {actor?.role === "STUDENT" && <EnrollButton courseId={id} />}
        <p className="form-notice">
          本站模擬上限 {rules.maxCredits} 學分，衝堂採
          {rules.conflictMode === "block" ? "禁止" : "警告"}、滿額採
          {rules.capacityMode === "block" ? "禁止" : "警告"}、先修不足採
          {rules.prerequisiteMode === "block" ? "禁止" : "警告"}
          。規則由本站管理員設定，非校方政策；模擬不扣除實際名額。
        </p>
        {actor ? (
          <CourseActions
            courseId={id}
            student={actor.role === "STUDENT"}
            initialPlans={plans}
            initialFavorite={!!favorite}
          />
        ) : (
          <>
            <p>登入本站學生帳號後，可加入並保存自己的模擬方案。</p>
            <Link href="/login" className="button">
              登入本站
            </Link>
          </>
        )}
      </section>
    </Workspace>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPanel />}>
      <Course {...props} />
    </Suspense>
  );
}