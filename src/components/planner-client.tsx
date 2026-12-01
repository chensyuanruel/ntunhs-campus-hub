"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import type { listPlans } from "@/lib/plans";
import type { ExportPlan } from "@/lib/calendar-export";
import { clock, weekNames } from "@/lib/planner-rules";
import { periodsOf } from "@/lib/course-time";
import { NOTICE } from "@/lib/constants";

type PlanView = Awaited<ReturnType<typeof listPlans>>[number];

async function call(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? "無法完成，請稍後重試。");
  return data;
}

export function CourseActions({
  courseId,
  student,
  initialPlans,
  initialFavorite,
}: {
  courseId: string;
  student: boolean;
  initialPlans: { id: string; name: string; version: number }[];
  initialFavorite: boolean;
}) {
  const [plans, setPlans] = useState(initialPlans),
    [selected, setSelected] = useState(initialPlans[0]?.id ?? ""),
    [favorite, setFavorite] = useState(initialFavorite),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [warnings, setWarnings] = useState<string[]>([]);

  async function act(kind: "add" | "favorite") {
    setBusy(true);
    setError("");
    setMessage("");
    setWarnings([]);
    try {
      if (kind === "favorite") {
        const data = await call(`/api/courses/${courseId}/favorite`, "PUT", { favorite: !favorite });
        setFavorite(data.favorite);
        setMessage(data.message);
      } else {
        const plan = plans.find((p) => p.id === selected);
        if (!plan) throw new Error("請先建立本學期的草稿方案。");
        const data = await call(`/api/plans/${plan.id}`, "PATCH", {
          operation: "add",
          courseId,
          version: plan.version,
        });
        setPlans(plans.map((p) => (p.id === plan.id ? { ...p, version: data.plan.version } : p)));
        setWarnings(data.plan.assessment.warnings);
        setMessage(data.message);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失敗，請重試。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="form-notice">{NOTICE}</p>
      <button className="subtle-button" disabled={busy} onClick={() => act("favorite")}>
        {favorite ? "取消收藏" : "收藏此公開課程"}
      </button>
      {student ? (
        <>
          <label className="planner-select-label">
            加入哪個方案？
            <select value={selected} onChange={(e) => setSelected(e.target.value)} disabled={busy || !plans.length}>
              {plans.length ? (
                plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              ) : (
                <option value="">尚無此學期的草稿方案</option>
              )}
            </select>
          </label>
          <button className="button" disabled={busy || !selected} onClick={() => act("add")}>
            {busy ? "處理中…" : "加入模擬方案"}
          </button>
          <p className="hint">只列出本課程學期的草稿方案；已確認的方案需先回到編輯模式。</p>
          <Link href={selected ? `/planner?plan=${selected}` : "/planner"}>建立或查看我的方案 →</Link>
        </>
      ) : (
        <p className="hint">選課方案僅開放學生帳號，教師及管理員仍可收藏公開模擬課程。</p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="form-success">
          {message}
        </p>
      )}
      {warnings.length > 0 && (
        <ul className="plan-warnings" aria-label="模擬規則提醒">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PlannerClient({
  initialPlans,
  terms,
  initialSelected,
}: {
  initialPlans: PlanView[];
  terms: { id: string; name: string }[];
  initialSelected?: string;
}) {
  const [plans, setPlans] = useState(initialPlans),
    [selected, setSelected] = useState(
      initialSelected && initialPlans.some((p) => p.id === initialSelected)
        ? initialSelected
        : initialPlans[0]?.id ?? ""
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const router = useRouter();
  const requestKey = useRef("");
  const plan = plans.find((p) => p.id === selected);

  async function refresh(prefer?: string) {
    const data = await call("/api/plans");
    setPlans(data.plans);
    const next =
      prefer && data.plans.some((p: { id: string }) => p.id === prefer) ? prefer : data.plans[0]?.id ?? "";
    setSelected(next);
    router.replace(next ? `/planner?plan=${next}` : "/planner", { scroll: false });
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!requestKey.current) requestKey.current = crypto.randomUUID();
      const result = await call("/api/plans", "POST", {
        name: data.get("name"),
        termId: data.get("termId"),
        requestKey: requestKey.current,
      });
      await refresh(result.plan.id);
      form.reset();
      requestKey.current = "";
      setMessage(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "建立失敗");
    } finally {
      setBusy(false);
    }
  }

  async function mutate(operation: string, extra: Record<string, unknown> = {}) {
    if (!plan) return;
    if (
      operation === "delete" &&
      !window.confirm(`刪除方案「${plan.name}」？只會刪除本站模擬方案，此動作無法復原。`)
    )
      return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await call(`/api/plans/${plan.id}`, "PATCH", {
        operation,
        version: plan.version,
        ...extra,
      });
      await refresh(result.plan.deleted ? undefined : result.plan.id);
      setMessage(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "方案操作失敗");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="form-notice">{NOTICE}。方案不等同正式選課，也不代表已修學分。所有操作只儲存在本站。</p>
      <section className="workspace-panel">
        <h2>建立學期方案</h2>
        <form
          onSubmit={create}
          onChange={() => {
            requestKey.current = "";
          }}
          className="plan-create"
        >
          <label>
            方案名稱
            <input name="name" placeholder="例如：秋季方案 A" required maxLength={60} />
          </label>
          <label>
            學期
            <select name="termId" required>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button className="button" disabled={busy}>
            {busy ? "處理中…" : "建立方案"}
          </button>
        </form>
      </section>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="form-success">
          {message}
        </p>
      )}
      {!plans.length ? (
        <section className="workspace-panel">
          <h2>還沒有模擬方案</h2>
          <p>先建立一份方案，再到課程查詢頁加入這個學期的課程。</p>
          <Link href="/courses">先探索課程 →</Link>
        </section>
      ) : (
        <>
          <label className="planner-select-label">
            目前方案
            <select
              value={selected}
              disabled={busy}
              onChange={(e) => {
                setSelected(e.target.value);
                router.replace(`/planner?plan=${e.target.value}`, { scroll: false });
                setError("");
                setMessage("");
              }}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.term.name}
                </option>
              ))}
            </select>
          </label>
          {plan && (
            <section className="workspace-panel">
              <div className="plan-heading">
                <div>
                  <span className="status-pill">{plan.status === "confirmed" ? "本站模擬已確認" : "草稿"}</span>
                  <h2>{plan.name}</h2>
                  {plan.archivedReason && <p className="form-notice">{plan.archivedReason}</p>}
                  <p>
                    {plan.term.name} · 共 <strong data-testid="plan-credits">{plan.assessment.totalCredits}</strong> 學分
                  </p>
                </div>
                <div className="quick-links">
                  <Link href={`/courses?termId=${plan.termId}`}>加入更多課程 →</Link>
                  <Link href={`/timetable?plan=${plan.id}`}>查看此方案週課表 →</Link>
                </div>
              </div>
              {plan.assessment.errors.length > 0 && (
                <div className="form-error">
                  <strong>目前規則下需要調整</strong>
                  <ul>
                    {plan.assessment.errors.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
              {plan.assessment.warnings.length > 0 && (
                <ul className="plan-warnings" aria-label="模擬規則提醒">
                  {plan.assessment.warnings.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
              {!plan.items.length ? (
                <p className="empty-note">尚未加入課程。到課程查詢挑選這個學期的模擬課程。</p>
              ) : (
                <div className="plan-course-list">
                  {plan.items.map((item) => (
                    <article key={item.id}>
                      <div>
                        <Link href={`/courses/${item.course.id}`}>
                          <strong>{item.course.name}</strong>
                        </Link>
                        <p>
                          {item.course.credits} 學分 · {item.course.code}
                        </p>
                        {item.course.meetings.length ? (
                          item.course.meetings.map((m) => (
                            <p key={m.id}>
                              星期{weekNames[m.weekday % 7]} {clock(m.startMinute)}–{clock(m.endMinute)} · {m.campus}／
                              {m.room}
                            </p>
                          ))
                        ) : (
                          <p>時間未定，無法檢查衝堂</p>
                        )}
                      </div>
                      <button
                        className="subtle-button"
                        disabled={busy || plan.status !== "draft"}
                        onClick={() => mutate("remove", { courseId: item.courseId })}
                      >
                        移除 {item.course.code}
                      </button>
                    </article>
                  ))}
                </div>
              )}
              <p className="hint">確認後仍可回到編輯；若規則變更，重新確認時會再次檢查。未排定時間的課程不會被忽略。</p>
              <div className="plan-actions">
                <button
                  className="button"
                  disabled={busy || (plan.status === "draft" && (!plan.items.length || !!plan.assessment.errors.length))}
                  onClick={() => mutate(plan.status === "confirmed" ? "edit" : "confirm")}
                >
                  {plan.status === "confirmed" ? "回到編輯模式" : "確認本站模擬方案"}
                </button>
                <button
                  className="subtle-button"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    void refresh(plan.id).catch(() => setError("載入失敗，請重試。"));
                  }}
                >
                  重新載入方案
                </button>
              </div>
              <div className="plan-maintenance">
                <form
                  key={`${plan.id}-${plan.version}-rename`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void mutate("rename", { name: new FormData(e.currentTarget).get("name") });
                  }}
                >
                  <label>
                    重新命名
                    <input name="name" required maxLength={60} defaultValue={plan.name} />
                  </label>
                  <button className="subtle-button" disabled={busy}>
                    儲存名稱
                  </button>
                </form>
                <form
                  key={`${plan.id}-${plan.version}-copy`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void mutate("copy", { name: new FormData(e.currentTarget).get("name") });
                  }}
                >
                  <label>
                    複製為新草稿
                    <input name="name" required maxLength={60} defaultValue={`${plan.name.slice(0, 55)} 副本`} />
                  </label>
                  <button className="subtle-button" disabled={busy}>
                    複製方案
                  </button>
                </form>
              </div>
              <button className="danger-button" disabled={busy} onClick={() => mutate("delete")}>
                刪除此方案
              </button>
            </section>
          )}
        </>
      )}
    </>
  );
}

// 依照校方課表圖片精準校準的第 1 節至第 14 節時間表（單位：當天午夜起算的分鐘數）
const PERIOD_SLOTS = [
  { period: 1, name: "第 1 節", startMinute: 490, endMinute: 540 },   // 08:10~09:00
  { period: 2, name: "第 2 節", startMinute: 550, endMinute: 600 },   // 09:10~10:00
  { period: 3, name: "第 3 節", startMinute: 610, endMinute: 660 },   // 10:10~11:00
  { period: 4, name: "第 4 節", startMinute: 670, endMinute: 720 },   // 11:10~12:00
  { period: 5, name: "第 5 節", startMinute: 760, endMinute: 810 },   // 12:40~13:30
  { period: 6, name: "第 6 節", startMinute: 820, endMinute: 870 },   // 13:40~14:30
  { period: 7, name: "第 7 節", startMinute: 880, endMinute: 930 },   // 14:40~15:30
  { period: 8, name: "第 8 節", startMinute: 940, endMinute: 990 },   // 15:40~16:30
  { period: 9, name: "第 9 節", startMinute: 1000, endMinute: 1050 }, // 16:40~17:30
  { period: 10, name: "第 10 節", startMinute: 1060, endMinute: 1110 }, // 17:40~18:30
  { period: 11, name: "第 11 節", startMinute: 1115, endMinute: 1165 }, // 18:35~19:25
  { period: 12, name: "第 12 節", startMinute: 1170, endMinute: 1220 }, // 19:30~20:20
  { period: 13, name: "第 13 節", startMinute: 1225, endMinute: 1275 }, // 20:25~21:15
  { period: 14, name: "第 14 節", startMinute: 1280, endMinute: 1330 }, // 21:20~22:10
];

const ROW_HEIGHT = 96; // 調高單節高度以容納放大後的清晰字體

export function TimetableClient({
  plan,
}: {
  plan: ExportPlan & { assessment: { totalCredits: number; errors: string[]; warnings: string[] } };
}) {
  const [view, setView] = useState<"week" | "list">("week");
  const [showFreeSlots, setShowFreeSlots] = useState(true);

  const rows = plan.items
    .flatMap((i) => i.course.meetings.map((m) => ({ course: i.course, meeting: m })))
    .sort((a, b) => a.meeting.weekday - b.meeting.weekday || a.meeting.startMinute - b.meeting.startMinute);

  // 預設顯示星期一～星期五；若學生有選到週末課程，自動擴充顯示六、日
  const hasWeekend = rows.some((r) => r.meeting.weekday === 6 || r.meeting.weekday === 7);
  const displayDays = hasWeekend ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5];

  function rowCard(row: (typeof rows)[number]) {
    return (
      <article className="timetable-course" key={`${row.course.id}-${row.meeting.id}`}>
        <span>
          {periodsOf(row.meeting)
            .map((p) => `${clock(p.startMinute)}–${clock(p.endMinute)}`)
            .join("、")}
        </span>
        <h3>
          <Link href={`/courses/${row.course.id}`}>{row.course.name}</Link>
        </h3>
        <p>
          {row.meeting.campus}／{row.meeting.room}
        </p>
        <p>{row.course.sourceTeachers || "來源未列教師"}</p>
        <small>
          {row.course.credits} 學分 · 星期{weekNames[row.meeting.weekday % 7]}
        </small>
      </article>
    );
  }

  // 預先計算每天每一格的顯示與跨列合併狀態（連堂課程合併成單一大框）
  type GridCell =
    | { type: "skip" }
    | { type: "course"; rowSpan: number; items: typeof rows }
    | { type: "empty" };

  const gridCells: Record<number, GridCell[]> = {};
  for (const day of displayDays) {
    const dayRows = rows.filter((r) => r.meeting.weekday === day);
    const cells: GridCell[] = PERIOD_SLOTS.map((slot) => {
      const matched = dayRows.filter(
        (r) => r.meeting.startMinute < slot.endMinute && r.meeting.endMinute > slot.startMinute
      );
      return matched.length > 0 ? { type: "course", rowSpan: 1, items: matched } : { type: "empty" };
    });

    // 若上下相鄰節次屬於同一組課程（例如連上兩節或三節），自動往下合併為同一個框
    let i = 0;
    while (i < cells.length) {
      const curr = cells[i];
      if (curr.type === "course") {
        const currSignature = curr.items.map((x) => `${x.course.id}-${x.meeting.id}`).join("|");
        let span = 1;
        while (i + span < cells.length) {
          const next = cells[i + span];
          if (next.type === "course") {
            const nextSignature = next.items.map((x) => `${x.course.id}-${x.meeting.id}`).join("|");
            if (nextSignature === currSignature) {
              cells[i + span] = { type: "skip" };
              span++;
              continue;
            }
          }
          break;
        }
        curr.rowSpan = span;
        i += span;
      } else {
        i++;
      }
    }
    gridCells[day] = cells;
  }

  return (
    <>
      <div className="workspace-panel">
        <h2>{plan.name}</h2>
        <p>
          {plan.term.name} · {plan.assessment.totalCredits} 學分 ·{" "}
          {plan.status === "confirmed" ? "本站模擬已確認" : "草稿方案"}
        </p>
        <p className="form-notice">
          {NOTICE}。課表來自本站方案；全部時間為 Asia/Taipei。點擊課表上的空堂格子可直接搜尋該節次可選課程；ICS
          依公開週次與各節時間匯出，排除行事曆假日，未排定課程另列於下方；不代表校方正式課表。
        </p>
        <div className="plan-actions print-hide">
          <button className="subtle-button" aria-pressed={view === "week"} onClick={() => setView("week")}>
            節次課表
          </button>
          <button className="subtle-button" aria-pressed={view === "list"} onClick={() => setView("list")}>
            清單視圖（適合手機）
          </button>
          {view === "week" && (
            <button
              className="subtle-button"
              aria-pressed={showFreeSlots}
              onClick={() => setShowFreeSlots((prev) => !prev)}
            >
              {showFreeSlots ? "隱藏空堂找課" : "顯示空堂找課"}
            </button>
          )}
          <button className="subtle-button" onClick={() => window.print()}>
            列印課表
          </button>
          <a className="subtle-button" href={`/api/plans/${plan.id}/export?format=ics`}>
            匯出 ICS
          </a>
          <a className="subtle-button" href={`/api/plans/${plan.id}/export?format=json`}>
            JSON 備份
          </a>
        </div>
        {plan.assessment.errors.length > 0 && (
          <ul className="form-error">
            {plan.assessment.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {plan.assessment.warnings.length > 0 && (
          <ul className="plan-warnings" aria-label="模擬規則提醒">
            {plan.assessment.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
        <Link className="print-hide" href={`/planner?plan=${plan.id}`}>
          ← 返回方案編輯
        </Link>
      </div>

      {view === "week" ? (
        <section className="workspace-panel" style={{ padding: "1rem", overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              minWidth: "840px",
              borderCollapse: "collapse",
              tableLayout: "fixed",
              textAlign: "center",
            }}
          >
            <thead>
              <tr style={{ backgroundColor: "#f1f5f9", borderBottom: "2px solid #cbd5e1" }}>
                <th
                  style={{
                    width: "136px",
                    padding: "0.85rem 0.5rem",
                    borderRight: "1px solid #cbd5e1",
                    color: "#1e293b",
                    fontSize: "1.05rem",
                  }}
                >
                  節次／時間
                </th>
                {displayDays.map((day) => (
                  <th
                    key={day}
                    style={{
                      padding: "0.85rem 0.5rem",
                      borderRight: "1px solid #e2e8f0",
                      color: "#0f172a",
                      fontSize: "1.1rem",
                    }}
                  >
                    星期{weekNames[day % 7]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIOD_SLOTS.map((slot, rowIndex) => {
                const startStr = clock(slot.startMinute);
                const endStr = clock(slot.endMinute);
                const isMorningEnd = slot.period === 4;
                const isAfternoonEnd = slot.period === 10;

                return (
                  <tr
                    key={slot.period}
                    style={{
                      height: `${ROW_HEIGHT}px`,
                      borderBottom:
                        isMorningEnd || isAfternoonEnd ? "3px solid #cbd5e1" : "1px solid #e2e8f0",
                    }}
                  >
                    {/* 最左側一列：第 1 節～第 14 節與對應時間 */}
                    <td
                      style={{
                        padding: "0.6rem 0.45rem",
                        backgroundColor: "#f8fafc",
                        borderRight: "1px solid #cbd5e1",
                        verticalAlign: "middle",
                        height: `${ROW_HEIGHT}px`,
                      }}
                    >
                      <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "1.02rem" }}>{slot.name}</div>
                      <div style={{ fontSize: "0.9rem", color: "#475569", marginTop: "0.2rem", fontWeight: 500 }}>
                        {startStr}~{endStr}
                      </div>
                    </td>

                    {/* 星期一～星期五（連堂課程整塊撐滿 rowSpan 高度） */}
                    {displayDays.map((day) => {
                      const cell = gridCells[day][rowIndex];
                      if (cell.type === "skip") return null;

                      if (cell.type === "course") {
                        const spanHeight = cell.rowSpan * ROW_HEIGHT;
                        return (
                          <td
                            key={`${day}-${slot.period}`}
                            rowSpan={cell.rowSpan}
                            style={{
                              padding: "0.4rem",
                              borderRight: "1px solid #e2e8f0",
                              verticalAlign: "stretch",
                              height: `${spanHeight}px`,
                              backgroundColor: "#ecfdf5",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "0.45rem",
                                height: "100%",
                                minHeight: `${spanHeight - 12}px`,
                                textAlign: "left",
                              }}
                            >
                              {cell.items.map((item) => (
                                <div
                                  key={`${item.course.id}-${item.meeting.id}`}
                                  style={{
                                    flex: 1,
                                    display: "flex",
                                    flexDirection: "column",
                                    justifyContent: "center",
                                    padding: "0.75rem 0.85rem",
                                    borderRadius: "0.55rem",
                                    backgroundColor: "#d1fae5",
                                    borderLeft: "4px solid #0f766e",
                                    boxSizing: "border-box",
                                  }}
                                >
                                  <span
                                    style={{
                                      display: "block",
                                      fontSize: "0.88rem",
                                      fontWeight: 600,
                                      color: "#0f766e",
                                      marginBottom: "0.3rem",
                                    }}
                                  >
                                    {clock(item.meeting.startMinute)}~{clock(item.meeting.endMinute)}
                                  </span>
                                  <Link
                                    href={`/courses/${item.course.id}`}
                                    style={{
                                      display: "block",
                                      fontWeight: 700,
                                      fontSize: "1.08rem",
                                      color: "#064e3b",
                                      textDecoration: "none",
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    {item.course.name}
                                  </Link>
                                  <span
                                    style={{
                                      display: "block",
                                      fontSize: "0.9rem",
                                      color: "#047857",
                                      marginTop: "0.35rem",
                                      lineHeight: 1.35,
                                    }}
                                  >
                                    {item.meeting.room || "未列教室"} · {item.course.sourceTeachers || "未列教師"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        );
                      }

                      const searchUrl = `/courses?termId=${encodeURIComponent(
                        plan.termId
                      )}&weekday=${day}&start=${encodeURIComponent(startStr)}&end=${encodeURIComponent(endStr)}`;

                      return (
                        <td
                          key={`${day}-${slot.period}`}
                          style={{
                            padding: "0.4rem",
                            borderRight: "1px solid #e2e8f0",
                            verticalAlign: "stretch",
                            height: `${ROW_HEIGHT}px`,
                            backgroundColor: "#ffffff",
                          }}
                        >
                          {showFreeSlots ? (
                            <Link
                              href={searchUrl}
                              className="print-hide"
                              title={`尋找星期${weekNames[day % 7]} ${slot.name}（${startStr}~${endStr}）可選課程`}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "100%",
                                height: `${ROW_HEIGHT - 14}px`,
                                borderRadius: "0.5rem",
                                border: "1.5px dashed #cbd5e1",
                                color: "#475569",
                                textDecoration: "none",
                                backgroundColor: "#f8fafc",
                                boxSizing: "border-box",
                              }}
                            >
                              <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f766e" }}>+ 空堂</span>
                              <span style={{ fontSize: "0.84rem", marginTop: "0.2rem" }}>點此找課</span>
                            </Link>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : rows.length ? (
        <div className="timetable-list">{rows.map(rowCard)}</div>
      ) : (
        <section className="workspace-panel">
          <h2>尚無排定時間的課程</h2>
          <p>請先加入課程，或參考下方未排定清單。</p>
        </section>
      )}

      <section className="workspace-panel">
        <h2>尚未排定時間</h2>
        {plan.items.some((i) => !i.course.meetings.length) ? (
          plan.items
            .filter((i) => !i.course.meetings.length)
            .map((i) => (
              <p key={i.course.id}>
                <Link href={`/courses/${i.course.id}`}>{i.course.name}</Link> · {i.course.credits} 學分 · 無法檢查衝堂；JSON
                備份仍包含此課程。
              </p>
            ))
        ) : (
          <p>此方案沒有未排定時間的課程。</p>
        )}
      </section>
    </>
  );
}

export function RulesForm({
  initial,
}: {
  initial: {
    version: number;
    maxCredits: number;
    conflictMode: string;
    capacityMode: string;
    prerequisiteMode: string;
  };
}) {
  const [rules, setRules] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await call("/api/admin/planner-rules", "PUT", {
        version: rules.version,
        maxCredits: Number(form.get("maxCredits")),
        conflictMode: form.get("conflictMode"),
        capacityMode: form.get("capacityMode"),
        prerequisiteMode: form.get("prerequisiteMode"),
      });
      setRules(result.rules);
      setMessage(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "儲存失敗");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="rules-form">
      <p className="form-notice">
        {NOTICE}。以下只影響本站模擬方案，完全不是校方選課規定。已儲存方案會在下次讀取或確認時重新驗證。
      </p>
      <label>
        模擬學分上限
        <input type="number" name="maxCredits" min={1} max={40} required defaultValue={rules.maxCredits} />
      </label>
      {[
        ["conflictMode", "衝堂"],
        ["capacityMode", "滿額"],
        ["prerequisiteMode", "先修不足"],
      ].map(([name, label]) => (
        <label key={name}>
          {label}
          <select name={name} defaultValue={rules[name as "conflictMode" | "capacityMode" | "prerequisiteMode"]}>
            <option value="block">禁止加入／確認</option>
            <option value="warn">警告，可繼續模擬</option>
          </select>
        </label>
      ))}
      <button className="button" disabled={busy}>
        {busy ? "儲存中…" : "儲存本站模擬規則"}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}
    </form>
  );
}