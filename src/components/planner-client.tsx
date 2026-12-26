"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent, CSSProperties } from "react";
import type { listPlans } from "@/lib/plans";
import type { ExportPlan } from "@/lib/calendar-export";
import { clock, weekNames } from "@/lib/planner-rules";
import { periodsOf,weeksOf } from "@/lib/course-time";
import {WalkingCheck} from "./walking-check";
import { NOTICE } from "@/lib/constants";
import { CourseReplacement } from "./course-replacement";
import { FormalEnrollmentReferral,CalendarIntegrationNotice } from "./course-resources";

type PlanView = Awaited<ReturnType<typeof listPlans>>[number];
type AutoEnrollItemResult = {
  status: "simulated_success" | "simulated_rejected";
  reason: string;
  isWaitlist?: boolean;
  code?: string;
  name?: string;
  credits?: number;
  scheduleText?: string;
};
type AutoEnrollResult = { submittedAt: string; items: Record<string, AutoEnrollItemResult> };
type EnrollWindowConfig = { stageName: string; openAt: string };
type WaitlistCourseItem = {
  courseId: string;
  code: string;
  name: string;
  credits: number;
  termId: string;
  scheduleText: string;
  meetings: { weekday: number; startMinute: number; endMinute: number }[];
};

function storageKeys(userId: string) { return {
  window: `ntunhs:v3:${encodeURIComponent(userId)}:window`,
  waitlist: `ntunhs:v3:${encodeURIComponent(userId)}:waitlist`,
  override: `ntunhs:v3:${encodeURIComponent(userId)}:override`,
  results: `ntunhs:v3:${encodeURIComponent(userId)}:results`,
}; }

const pill = (bg: string, color: string, radius = "999px"): CSSProperties => ({
  fontSize: "0.88rem",
  padding: "0.18rem 0.62rem",
  borderRadius: radius,
  fontWeight: 600,
  backgroundColor: bg,
  color,
});

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, val: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

const pad2 = (n: number) => n.toString().padStart(2, "0");
const formatClockSeconds = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

function formatDateTimeDisplay(isoLocal: string) {
  if (!isoLocal) return "";
  const d = new Date(isoLocal);
  if (Number.isNaN(d.getTime())) return isoLocal;
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(
    d.getMinutes()
  )}:00`;
}

function isElectiveCourse(course: unknown): boolean {
  const obj = (course ?? {}) as Record<string, unknown>;
  const raw = String(obj.kind ?? obj.category ?? obj.courseType ?? obj.type ?? obj.requiredType ?? "").toLowerCase();
  if (raw === "elective" || raw.includes("選修")) return true;
  if (raw === "required" || raw.includes("必修")) return false;
  if (typeof obj.required === "boolean") return !obj.required;
  if (typeof obj.isRequired === "boolean") return !obj.isRequired;
  return true;
}

function extractCourseCreditsFromPage(mainEl: Element): number {
  for (const el of Array.from(mainEl.querySelectorAll("dt, th, strong, span, p, div"))) {
    const t = el.textContent?.trim() ?? "";
    if (t === "學分" || t === "學分數") {
      const m = (el.nextElementSibling?.textContent?.trim() ?? "").match(/^(\d{1,2})(?:\s*學分)?$/);
      if (m && Number(m[1]) <= 12) return Number(m[1]);
    }
  }
  const lines = (mainEl.textContent ?? "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !l.includes("上限") && !l.includes("不代表"));
  for (const re of [/[·・]\s*(\d{1,2})\s*學分/, /\b(\d{1,2})\s*學分\b/]) {
    for (const l of lines) {
      const m = l.match(re);
      if (m && Number(m[1]) <= 12) return Number(m[1]);
    }
  }
  return 2;
}

async function call(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message ?? "無法完成，請稍後重試。");
  return data;
}

export function CourseActions({
  userId,
  courseId,
  student,
  initialPlans,
  initialFavorite,
}: {
  userId: string;
  courseId: string;
  student: boolean;
  initialPlans: { id: string; name: string; version: number }[];
  initialFavorite: boolean;
}) {
  const KEYS = storageKeys(userId);
  const [plans, setPlans] = useState(initialPlans),
    [selected, setSelected] = useState(initialPlans[0]?.id ?? ""),
    [favorite, setFavorite] = useState(initialFavorite),
    [inWaitlist, setInWaitlist] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => setInWaitlist(readStorage<WaitlistCourseItem[]>(KEYS.waitlist, []).some((x) => x.courseId === courseId));
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener("storage", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("storage", refresh); };
  }, [courseId, KEYS.waitlist]);

  function toggleWaitlist() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const list = readStorage<WaitlistCourseItem[]>(KEYS.waitlist, []);
      if (list.some((x) => x.courseId === courseId)) {
        writeStorage(
          KEYS.waitlist,
          list.filter((x) => x.courseId !== courseId)
        );
        setInWaitlist(false);
        setMessage("已從候補／考慮名單移除此課程。");
      } else {
        const mainEl = document.querySelector("main") ?? document.body;
        const mainText = mainEl.innerText || "";
        const codeMatch = mainText.match(/\b\d{8,14}[A-Z0-9]*\b/);
        const timeLine = mainText.match(/星期[一二三四五六日]\s*\d{2}:\d{2}[–~]\d{2}:\d{2}[^\n]*/)?.[0] ?? "";
        const meetings: WaitlistCourseItem["meetings"] = [];
        if (timeLine) {
          const dayIdx = ["日", "一", "二", "三", "四", "五", "六"].indexOf(timeLine.charAt(2));
          const times = timeLine.match(/(\d{2}):(\d{2})/g);
          if (dayIdx >= 0 && times && times.length >= 2) {
            const [sh, sm] = times[0].split(":").map(Number);
            const [eh, em] = times[1].split(":").map(Number);
            meetings.push({ weekday: dayIdx === 0 ? 7 : dayIdx, startMinute: sh * 60 + sm, endMinute: eh * 60 + em });
          }
        }
        writeStorage(KEYS.waitlist, [
          ...list,
          {
            courseId,
            code: codeMatch ? codeMatch[0] : courseId.replace(/^ntunhs-\d+-/, ""),
            name: mainEl.querySelector("h1, article h2")?.textContent?.trim() || "候補課程",
            credits: extractCourseCreditsFromPage(mainEl),
            termId: "",
            scheduleText: timeLine.trim() || "詳見課程頁面",
            meetings,
          },
        ]);
        setInWaitlist(true);
        setMessage("已加入「候補／考慮名單」！僅保存在目前帳號的瀏覽器中，不代表正式候補或實際選課。");
      }
    } catch {
      setError("候補名單操作失敗，請稍後重試。");
    } finally {
      setBusy(false);
    }
  }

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
    <div style={{ fontSize: "1.05rem" }}>
      <p className="form-notice">{NOTICE}</p>
      <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        <button className="subtle-button" disabled={busy} onClick={() => act("favorite")}>
          {favorite ? "取消收藏" : "收藏此公開課程"}
        </button>
        {student && (
          <button
            type="button"
            className="subtle-button"
            disabled={busy}
            onClick={toggleWaitlist}
            style={
              inWaitlist
                ? { borderColor: "#0f766e", backgroundColor: "#f0fdfa", color: "#0f766e", fontWeight: 600 }
                : undefined
            }
          >
            {inWaitlist ? "✓ 已在候補／考慮名單（點擊移除）" : "+ 加入候補／考慮名單"}
          </button>
        )}
      </div>
      {student ? (
        <>
          <label className="planner-select-label" style={{ fontSize: "1.05rem" }}>
            加入哪個方案？
            <select
              aria-label="加入哪個方案？"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              disabled={busy || !plans.length}
              style={{ fontSize: "1.05rem" }}
            >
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
          <button
            className="button"
            disabled={busy || !selected}
            onClick={() => act("add")}
            style={{ fontSize: "1.05rem" }}
          >
            {busy ? "處理中…" : "加入模擬方案"}
          </button>
          <CourseReplacement courseId={courseId} planId={selected} onSaved={version => { setPlans(previous => previous.map(plan => plan.id === selected ? {...plan, version} : plan)); setMessage("本站試排已更新，未送交學校。"); }} />
          <p className="hint" style={{ fontSize: "0.95rem" }}>
            只列出本課程學期的草稿方案；若還在考慮或與現有課程衝堂，可先點上方「加入候補／考慮名單」。
          </p>
          <Link href={selected ? `/planner?plan=${selected}` : "/planner"} style={{ fontSize: "1.05rem" }}>
            建立或查看我的方案 →
          </Link>
        </>
      ) : (
        <p className="hint" style={{ fontSize: "0.95rem" }}>
          選課方案僅開放學生帳號，教師及管理員仍可收藏公開模擬課程。
        </p>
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
  userId,
  initialPlans,
  terms,
  initialSelected,
}: {
  userId: string;
  initialPlans: PlanView[];
  terms: { id: string; name: string }[];
  initialSelected?: string;
}) {
  const KEYS = storageKeys(userId);
  const [plans, setPlans] = useState(initialPlans),
    [selected, setSelected] = useState(
      initialSelected && initialPlans.some((p) => p.id === initialSelected)
        ? initialSelected
        : initialPlans[0]?.id ?? ""
    ),
    [busy, setBusy] = useState(false),
    [enrolling, setEnrolling] = useState(false),
    [editingName, setEditingName] = useState(false),
    [showCreateForm, setShowCreateForm] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [overrideMap, setOverrideMap] = useState<Record<string, Record<string, boolean>>>({}),
    [enrollResults, setEnrollResults] = useState<Record<string, AutoEnrollResult>>({}),
    [waitlist, setWaitlist] = useState<WaitlistCourseItem[]>([]),
    [now, setNow] = useState<Date | null>(null),
    [enrollWindow, setEnrollWindow] = useState<EnrollWindowConfig | null>(null);

  const router = useRouter();
  const requestKey = useRef("");
  const plan = plans.find((p) => p.id === selected);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const loadTimer = window.setTimeout(() => {
    setNow(new Date());
    setOverrideMap(readStorage(KEYS.override, {}));
    setEnrollResults(readStorage(KEYS.results, {}));
    setEnrollWindow(readStorage(KEYS.window, null));
    setWaitlist(readStorage(KEYS.waitlist, []));
    }, 0);
    return () => { window.clearInterval(timer); window.clearTimeout(loadTimer); };
  }, [KEYS.override, KEYS.results, KEYS.window, KEYS.waitlist]);

  const isCoursePre = (planId: string, item: PlanView["items"][number]) =>
    typeof overrideMap[planId]?.[item.courseId] === "boolean"
      ? overrideMap[planId][item.courseId]
      : !isElectiveCourse(item.course);

  function togglePre(planId: string, item: PlanView["items"][number]) {
    const next = {
      ...overrideMap,
      [planId]: { ...(overrideMap[planId] ?? {}), [item.courseId]: !isCoursePre(planId, item) },
    };
    setOverrideMap(next);
    writeStorage(KEYS.override, next);
  }

  function removeWaitlist(courseId: string) {
    const next = waitlist.filter((x) => x.courseId !== courseId);
    setWaitlist(next);
    writeStorage(KEYS.waitlist, next);
  }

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
      setShowCreateForm(false);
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
      if (operation === "rename") setEditingName(false);
      setMessage(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "方案操作失敗");
    } finally {
      setBusy(false);
    }
  }

  const coursesToAdd = plan ? plan.items.filter((i) => !isCoursePre(plan.id, i)) : [];
  const preCourses = plan ? plan.items.filter((i) => isCoursePre(plan.id, i)) : [];
  const currentResult = plan ? enrollResults[plan.id] : undefined;
  const isBeforeOpen = enrollWindow?.openAt && now ? now.getTime() < new Date(enrollWindow.openAt).getTime() : false;

  function runOneClickEnroll() {
    if (!plan || !coursesToAdd.length) return;
    setEnrolling(true);
    setTimeout(() => {
      const timeStr = formatClockSeconds(new Date());
      const items: Record<string, AutoEnrollItemResult> = Object.fromEntries(
        Object.entries(currentResult?.items ?? {}).filter(([, v]) => v.isWaitlist)
      );
      coursesToAdd.forEach((item) => {
        const isFull = plan.assessment.warnings.some(
          (w) => w.includes(item.course.name) && (w.includes("滿額") || w.includes("名額"))
        );
        items[item.courseId] = isFull
          ? { status: "simulated_rejected", reason: "本站模擬：課程快照顯示可能滿額，並非校方即時結果" }
          : { status: "simulated_success", reason: "本站模擬完成；未送交校方、未寫入正式課表" };
      });
      const next = { ...enrollResults, [plan.id]: { submittedAt: timeStr, items } };
      setEnrollResults(next);
      writeStorage(KEYS.results, next);
      setEnrolling(false);
    }, 650);
  }

  async function enrollFromWaitlist(wItem: WaitlistCourseItem) {
    if (!plan) return;
    setEnrolling(true);
    setError("");
    setMessage("");
    try {
      if (plan.status !== "draft") throw new Error("只有草稿方案可加入候補課程；請先複製為草稿。");
      if (plan.status === "draft") {
        const data = await call(`/api/plans/${plan.id}`, "PATCH", {
            operation: "add",
            courseId: wItem.courseId,
            version: plan.version,
          });
        setPlans((prev) => prev.map((p) => (p.id === plan.id ? data.plan : p)));
      }
      const timeStr = formatClockSeconds(new Date());
      const existing = enrollResults[plan.id] ?? { submittedAt: timeStr, items: {} };
      const next = {
        ...enrollResults,
        [plan.id]: {
          submittedAt: timeStr,
          items: {
            ...existing.items,
            [wItem.courseId]: {
              status: "simulated_success" as const,
              reason: "本站模擬完成；未送交校方、未寫入正式課表",
              isWaitlist: true,
              code: wItem.code,
              name: wItem.name,
              credits: wItem.credits > 12 ? 2 : wItem.credits,
              scheduleText: wItem.scheduleText,
            },
          },
        },
      };
      setEnrollResults(next);
      writeStorage(KEYS.results, next);
      setMessage(`已將「${wItem.name}」加入本站草稿方案；未送交校方。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "加入本站方案失敗；未產生成功結果。");
    } finally {
      setEnrolling(false);
    }
  }

  function resetOneClickEnroll() {
    if (!plan) return;
    const next = { ...enrollResults };
    delete next[plan.id];
    setEnrollResults(next);
    writeStorage(KEYS.results, next);
  }

  function checkWaitlistConflict(wItem: WaitlistCourseItem): string | null {
    if (!plan || !wItem.meetings.length) return null;
    for (const item of plan.items) {
      if (item.courseId === wItem.courseId || currentResult?.items[item.courseId]?.status === "simulated_rejected")
        continue;
      for (const m of item.course.meetings) {
        for (const wm of wItem.meetings) {
          if (m.weekday === wm.weekday && m.startMinute < wm.endMinute && m.endMinute > wm.startMinute) {
            return `與「${item.course.name}」衝堂`;
          }
        }
      }
    }
    return null;
  }

  const waitlistEnrolled = currentResult
    ? Object.entries(currentResult.items).filter(([, r]) => r.isWaitlist && !coursesToAdd.some((c) => c.courseId === r.code))
    : [];
  const totalEnrollingCount =
    coursesToAdd.length + waitlistEnrolled.filter(([cId]) => !coursesToAdd.some((c) => c.courseId === cId)).length;

  return (
    <div style={{ fontSize: "1.08rem", lineHeight: 1.6 }}>
      {plan && <FormalEnrollmentReferral courses={plan.items.map(item=>({id:item.courseId,name:item.course.name,code:item.course.code}))} termName={plan.term.name}/>}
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
        <section className="workspace-panel" style={{ padding: "1.2rem 1.35rem" }}>
          <h2 style={{ fontSize: "1.35rem", marginTop: 0 }}>建立第一份模擬方案</h2>
          <form
            onSubmit={create}
            onChange={() => (requestKey.current = "")}
            style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap", alignItems: "flex-end", marginTop: "0.65rem" }}
          >
            <label style={{ fontSize: "1.08rem", flex: "1 1 210px" }}>
              方案名稱
              <input
                name="name"
                placeholder="例如：秋季方案 A"
                required
                maxLength={60}
                style={{ fontSize: "1.08rem", padding: "0.5rem 0.7rem" }}
              />
            </label>
            <label style={{ fontSize: "1.08rem", flex: "1 1 190px" }}>
              學期
              <select name="termId" required style={{ fontSize: "1.08rem", padding: "0.5rem 0.7rem" }}>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="button" disabled={busy} style={{ fontSize: "1.08rem", padding: "0.55rem 1.1rem" }}>
              {busy ? "處理中…" : "建立方案"}
            </button>
          </form>
        </section>
      ) : (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.85rem",
              marginBottom: "1rem",
              padding: "0.85rem 1.15rem",
              borderRadius: "0.7rem",
              backgroundColor: "#f8fafc",
              border: "1.5px solid #cbd5e1",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", flex: 1 }}>
              <label
                htmlFor="active-plan-select"
                style={{ fontSize: "1.22rem", fontWeight: 700, color: "#0f172a", margin: 0, whiteSpace: "nowrap" }}
              >
                目前方案：
              </label>
              <select
                id="active-plan-select"
                value={selected}
                disabled={busy}
                style={{
                  fontSize: "1.18rem",
                  fontWeight: 600,
                  padding: "0.5rem 0.85rem",
                  minWidth: "260px",
                  maxWidth: "420px",
                  margin: 0,
                }}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setEditingName(false);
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
            </div>

            <button
              type="button"
              className="subtle-button"
              disabled={busy}
              onClick={() => setShowCreateForm((prev) => !prev)}
              style={{ fontSize: "1.08rem", padding: "0.5rem 1rem", fontWeight: 700 }}
            >
              {showCreateForm ? "收起新增欄位" : "+ 新增學期方案"}
            </button>

            {showCreateForm && (
              <form
                onSubmit={create}
                onChange={() => (requestKey.current = "")}
                style={{
                  width: "100%",
                  display: "flex",
                  gap: "0.75rem",
                  flexWrap: "wrap",
                  alignItems: "center",
                  paddingTop: "0.75rem",
                  marginTop: "0.2rem",
                  borderTop: "1px dashed #cbd5e1",
                }}
              >
                <input
                  name="name"
                  placeholder="輸入新方案名稱（例：方案 B）"
                  required
                  maxLength={60}
                  aria-label="新方案名稱"
                  style={{ fontSize: "1.08rem", padding: "0.48rem 0.75rem", flex: "1 1 220px", margin: 0 }}
                />
                <select
                  name="termId"
                  required
                  aria-label="選擇學期"
                  style={{ fontSize: "1.08rem", padding: "0.48rem 0.75rem", flex: "0 1 210px", margin: 0 }}
                >
                  {terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  className="button"
                  disabled={busy}
                  style={{ fontSize: "1.06rem", padding: "0.5rem 1.1rem", whiteSpace: "nowrap" }}
                >
                  {busy ? "建立中…" : "確認建立"}
                </button>
              </form>
            )}
          </div>

          {plan && (
            <section className="workspace-panel">
              <div className="plan-heading">
                <div style={{ flex: 1 }}>
                  <span className="status-pill" style={{ fontSize: "0.95rem" }}>
                    {plan.status === "confirmed" ? "本站模擬已確認" : "草稿"}
                  </span>

                  {editingName ? (
                    <form
                      key={`${plan.id}-${plan.version}-rename`}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void mutate("rename", { name: new FormData(e.currentTarget).get("name") });
                      }}
                      style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.45rem" }}
                    >
                      <input
                        name="name"
                        required
                        maxLength={60}
                        defaultValue={plan.name}
                        autoFocus
                        style={{ fontSize: "1.25rem", fontWeight: 700, padding: "0.35rem 0.65rem", maxWidth: "340px" }}
                      />
                      <button className="button" disabled={busy} style={{ fontSize: "0.98rem" }}>
                        儲存名稱
                      </button>
                      <button
                        type="button"
                        className="subtle-button"
                        disabled={busy}
                        onClick={() => setEditingName(false)}
                        style={{ fontSize: "0.98rem" }}
                      >
                        取消
                      </button>
                    </form>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.35rem" }}>
                      <h2 style={{ fontSize: "1.5rem", margin: 0 }}>{plan.name}</h2>
                      <button
                        type="button"
                        className="subtle-button"
                        disabled={busy}
                        onClick={() => setEditingName(true)}
                        style={{ fontSize: "0.92rem", padding: "0.25rem 0.7rem" }}
                      >
                        編輯名稱
                      </button>
                      <button
                        type="button"
                        className="subtle-button"
                        disabled={busy}
                        onClick={() => void mutate("copy", { name: `${plan.name.slice(0, 55)} 副本` })}
                        style={{ fontSize: "0.92rem", padding: "0.25rem 0.7rem" }}
                      >
                        複製方案
                      </button>
                    </div>
                  )}

                  {plan.archivedReason && <p className="form-notice">{plan.archivedReason}</p>}
                  <p style={{ fontSize: "1.12rem", marginTop: "0.35rem" }}>
                    {plan.term.name} · 共 <strong data-testid="plan-credits">{plan.assessment.totalCredits}</strong> 學分
                  </p>
                </div>
                <div className="quick-links" style={{ fontSize: "1.05rem" }}>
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
                  {plan.items.map((item) => {
                    const isPre = isCoursePre(plan.id, item);
                    const isElective = isElectiveCourse(item.course);
                    const isWaitlistAdded = currentResult?.items[item.courseId]?.isWaitlist;
                    return (
                      <article key={item.id} style={{ padding: "1rem 0" }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                            <Link href={`/courses/${item.course.id}`} style={{ fontSize: "1.2rem" }}>
                              <strong>
                                {item.course.name}
                                {isWaitlistAdded ? "（候補課程）" : ""}
                              </strong>
                            </Link>
                            <span style={pill("#f1f5f9", "#475569", "0.35rem")}>{isElective ? "選修" : "必修"}</span>
                            <span style={isPre ? pill("#e0e7ff", "#3730a3") : pill("#dcfce7", "#166534")}>
                              {isPre ? "本站標記的預選必修" : "待一鍵加選"}
                            </span>
                          </div>
                          <p style={{ fontSize: "1.02rem", marginTop: "0.25rem" }}>
                            {item.course.credits} 學分 · {item.course.code}
                          </p>
                          {item.course.meetings.length ? (
                            item.course.meetings.map((m) => (
                              <p key={m.id} style={{ fontSize: "1.02rem" }}>
                                星期{weekNames[m.weekday % 7]} {clock(m.startMinute)}–{clock(m.endMinute)} · {m.campus}／
                                {m.room}
                              </p>
                            ))
                          ) : (
                            <p style={{ fontSize: "1.02rem" }}>時間未定，無法檢查衝堂</p>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
                          <button
                            type="button"
                            className="subtle-button"
                            style={{ fontSize: "0.98rem" }}
                            disabled={busy || enrolling}
                            onClick={() => togglePre(plan.id, item)}
                          >
                            {isPre ? "改為待一鍵加選" : "標記為本站標記的預選必修"}
                          </button>
                          <button
                            className="subtle-button"
                            style={{ fontSize: "0.98rem" }}
                            disabled={busy || plan.status !== "draft"}
                            onClick={() => mutate("remove", { courseId: item.courseId })}
                          >
                            移除 {item.course.code}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <p className="hint" style={{ fontSize: "0.98rem" }}>
                確認後仍可回到編輯；若規則變更，重新確認時會再次檢查。未排定時間的課程不會被忽略。
              </p>
              <div className="plan-actions">
                <button
                  className="button"
                  style={{ fontSize: "1.05rem" }}
                  disabled={busy || (plan.status === "draft" && (!plan.items.length || !!plan.assessment.errors.length))}
                  onClick={() => mutate(plan.status === "confirmed" ? "edit" : "confirm")}
                >
                  {plan.status === "confirmed" ? "回到編輯模式" : "確認本站模擬方案"}
                </button>
                <button
                  className="subtle-button"
                  style={{ fontSize: "1.05rem" }}
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    void refresh(plan.id).catch(() => setError("載入失敗，請重試。"));
                  }}
                >
                  重新載入方案
                </button>
              </div>

              {/* 一鍵加選課程、即時系統時間與候補名單遞補區塊 */}
              {(plan.items.length > 0 || waitlist.length > 0 || waitlistEnrolled.length > 0) && (
                <div
                  style={{
                    marginTop: "1.5rem",
                    padding: "1.35rem",
                    borderRadius: "0.75rem",
                    backgroundColor: "#f0fdf4",
                    border: "1.5px solid #86efac",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                    <h3 style={{ fontSize: "1.35rem", color: "#064e3b", margin: 0 }}>一鍵加選課程</h3>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                      <div
                        style={{
                          padding: "0.4rem 0.85rem",
                          borderRadius: "0.5rem",
                          backgroundColor: "#ffffff",
                          border: "1px solid #cbd5e1",
                          fontFamily: "monospace",
                          fontSize: "1.08rem",
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                      >
                        系統時間：{now ? formatClockSeconds(now) : "--:--:--"}
                      </div>
                      {currentResult && (
                        <button type="button" className="subtle-button" style={{ fontSize: "0.98rem" }} onClick={resetOneClickEnroll}>
                          重設模擬狀態
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: "0.85rem",
                      padding: "0.7rem 0.95rem",
                      borderRadius: "0.5rem",
                      backgroundColor: "#ffffff",
                      border: "1px solid #bbf7d0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                      fontSize: "1.04rem",
                    }}
                  >
                    <div>
                      <strong>開放選課時間：</strong>
                      {enrollWindow?.openAt ? (
                        <span>
                          {enrollWindow.stageName ? `${enrollWindow.stageName} · ` : ""}
                          {formatDateTimeDisplay(enrollWindow.openAt)}
                        </span>
                      ) : (
                        <span style={{ color: "#475569" }}>尚未由系統管理者設定（目前可直接進行模擬加選）</span>
                      )}
                    </div>
                    {enrollWindow?.openAt && (
                      <span style={isBeforeOpen ? pill("#fef3c7", "#92400e") : pill("#dcfce7", "#166534")}>
                        {isBeforeOpen ? "尚未到開放時間" : "開放選課中"}
                      </span>
                    )}
                  </div>

                  <p style={{ fontSize: "1.05rem", color: "#1e293b", marginTop: "0.85rem" }}>
                    系統已自動過濾 <strong>{preCourses.length}</strong> 門本站標記的預選必修，以下為本次加選課程明細（共{" "}
                    <strong>{totalEnrollingCount}</strong> 門）：
                  </p>

                  <div style={{ marginTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    {coursesToAdd.map((item) => {
                      const res = currentResult?.items[item.courseId];
                      const isOk = res?.status === "simulated_success";
                      const isRejected = res?.status === "simulated_rejected";
                      return (
                        <div
                          key={`enroll-queue-${item.id}`}
                          style={{
                            padding: "0.85rem 1rem",
                            borderRadius: "0.55rem",
                            backgroundColor: "#ffffff",
                            border: "1px solid #cbd5e1",
                            borderLeft: res ? `5px solid ${isOk ? "#16a34a" : "#dc2626"}` : "5px solid #0f766e",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "0.5rem",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "1.12rem", fontWeight: 700, color: "#0f172a" }}>
                              {item.course.code} · {item.course.name}（{item.course.credits} 學分）
                              {res?.isWaitlist ? "（候補課程）" : ""}
                            </div>
                            <div style={{ fontSize: "0.96rem", color: "#475569", marginTop: "0.2rem" }}>
                              {item.course.meetings.length
                                ? item.course.meetings
                                    .map(
                                      (m) =>
                                        `星期${weekNames[m.weekday % 7]} ${clock(m.startMinute)}–${clock(m.endMinute)}  ${
                                          m.room || ""
                                        }`
                                    )
                                    .join("、")
                                : "時間未定"}
                            </div>
                            {res && (
                              <div
                                style={{
                                  fontSize: "0.98rem",
                                  fontWeight: 600,
                                  color: isOk ? "#15803d" : "#b91c1c",
                                  marginTop: "0.25rem",
                                }}
                              >
                                {res.reason}
                              </div>
                            )}
                          </div>
                          <span
                            style={
                              isOk
                                ? pill("#dcfce7", "#166534")
                                : isRejected
                                ? pill("#fee2e2", "#991b1b")
                                : pill("#f0fdfa", "#0f766e")
                            }
                          >
                            {isOk ? "模擬完成" : isRejected ? "模擬未通過" : "選修・待加選"}
                          </span>
                        </div>
                      );
                    })}

                    {waitlistEnrolled
                      .filter(([cId]) => !coursesToAdd.some((c) => c.courseId === cId))
                      .map(([cId, res]) => (
                        <div
                          key={`waitlist-res-${cId}`}
                          style={{
                            padding: "0.85rem 1rem",
                            borderRadius: "0.55rem",
                            backgroundColor: "#ffffff",
                            border: "1px solid #cbd5e1",
                            borderLeft: "5px solid #16a34a",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "0.5rem",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "1.12rem", fontWeight: 700, color: "#0f172a" }}>
                              {res.code || cId.replace(/^ntunhs-\d+-/, "")} · {res.name || "候補課程"}（
                              {(res.credits ?? 2) > 12 ? 2 : res.credits ?? 2} 學分）（候補課程）
                            </div>
                            <div style={{ fontSize: "0.96rem", color: "#475569", marginTop: "0.2rem" }}>
                              {res.scheduleText || "詳見課程頁面"}
                            </div>
                            <div style={{ fontSize: "0.98rem", fontWeight: 600, color: "#15803d", marginTop: "0.25rem" }}>
                              {res.reason}
                            </div>
                          </div>
                          <span style={pill("#dcfce7", "#166534")}>模擬完成</span>
                        </div>
                      ))}
                  </div>

                  <div style={{ marginTop: "1rem", display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      type="button"
                      className="button"
                      disabled={enrolling || coursesToAdd.length === 0 || !!plan.assessment.errors.length}
                      onClick={runOneClickEnroll}
                      style={{ fontSize: "1.12rem", padding: "0.75rem 1.35rem", fontWeight: 700 }}
                    >
                      {enrolling
                        ? "正在產生本站模擬結果…"
                        : currentResult
                        ? `已於 ${currentResult.submittedAt} 完成本站模擬`
                        : `模擬加選（${coursesToAdd.length} 門）`}
                    </button>
                    <a
                      className="subtle-button"
                      style={{ fontSize: "1.02rem" }}
                      href="https://system16.ntunhs.edu.tw/myNTUNHS_coc/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      前往校方正式選課入口 ↗
                    </a>
                  </div>

                  {plan.assessment.errors.length > 0 && (
                    <p className="form-error" style={{ marginTop: "0.6rem" }}>
                      目前方案尚有衝堂或超修錯誤，請先排除後再執行一鍵加選。
                    </p>
                  )}

                  {/* 預選（候補／考慮名單）課程區 */}
                  <div style={{ marginTop: "1.25rem", paddingTop: "1.1rem", borderTop: "1.5px dashed #86efac" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                      <strong style={{ fontSize: "1.15rem", color: "#064e3b" }}>
                        預選（候補／考慮名單）課程（{waitlist.length} 門）
                      </strong>
                      <Link href={`/courses?termId=${plan.termId}`} style={{ fontSize: "0.98rem" }}>
                        + 前往課程查詢加入候補 →
                      </Link>
                    </div>
                    <p style={{ fontSize: "0.96rem", color: "#334155", marginTop: "0.25rem" }}>
                      還在考慮或與課表衝堂的課程可先存在候補名單，若有課程額滿落選或臨時想改選，免先加進課表即可直接點擊遞補加選。
                    </p>

                    {waitlist.length === 0 ? (
                      <p style={{ fontSize: "0.98rem", color: "#64748b", marginTop: "0.5rem" }}>
                        尚無候補課程（可在任一課程詳情頁點選「+ 加入候補／考慮名單」）。
                      </p>
                    ) : (
                      <div style={{ marginTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                        {waitlist.map((wItem) => {
                          const conflictMsg = checkWaitlistConflict(wItem);
                          const isAdded =
                            currentResult?.items[wItem.courseId]?.status === "simulated_success" ||
                            plan.items.some((i) => i.courseId === wItem.courseId);
                          return (
                            <div
                              key={`wait-${wItem.courseId}`}
                              style={{
                                padding: "0.8rem 1rem",
                                borderRadius: "0.55rem",
                                backgroundColor: isAdded ? "#f8fafc" : "#ffffff",
                                border: "1px solid #cbd5e1",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                flexWrap: "wrap",
                                gap: "0.75rem",
                              }}
                            >
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                  <Link href={`/courses/${wItem.courseId}`} style={{ fontSize: "1.1rem", fontWeight: 700 }}>
                                    {wItem.name}
                                  </Link>
                                  {isAdded ? (
                                    <span style={pill("#dcfce7", "#166534")}>✓ 已加選</span>
                                  ) : (
                                    <span style={conflictMsg ? pill("#fef3c7", "#92400e") : pill("#e0f2fe", "#075985")}>
                                      {conflictMsg ? `候補備案（${conflictMsg}）` : "無衝堂・可隨時遞補"}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: "0.96rem", color: "#475569", marginTop: "0.2rem" }}>
                                  {wItem.code} · {wItem.credits > 12 ? 2 : wItem.credits} 學分 · {wItem.scheduleText}
                                </div>
                              </div>

                              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                                {isAdded ? (
                                  <span
                                    style={{
                                      fontSize: "0.95rem",
                                      fontWeight: 700,
                                      padding: "0.4rem 0.85rem",
                                      borderRadius: "0.45rem",
                                      backgroundColor: "#e2e8f0",
                                      color: "#334155",
                                    }}
                                  >
                                    已加選
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    className="button"
                                    disabled={enrolling}
                                    onClick={() => void enrollFromWaitlist(wItem)}
                                    style={{ fontSize: "0.98rem", padding: "0.45rem 0.9rem" }}
                                  >
                                    立即遞補加選
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="subtle-button"
                                  disabled={enrolling}
                                  onClick={() => removeWaitlist(wItem.courseId)}
                                  style={{ fontSize: "0.95rem" }}
                                >
                                  移除
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div style={{ marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid #e2e8f0" }}>
                <button className="danger-button" disabled={busy} onClick={() => mutate("delete")} style={{ fontSize: "1.02rem" }}>
                  刪除此方案
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const PERIOD_SLOTS = [
  { period: 1, name: "第 1 節", startMinute: 490, endMinute: 540 },
  { period: 2, name: "第 2 節", startMinute: 550, endMinute: 600 },
  { period: 3, name: "第 3 節", startMinute: 610, endMinute: 660 },
  { period: 4, name: "第 4 節", startMinute: 670, endMinute: 720 },
  { period: 5, name: "第 5 節", startMinute: 760, endMinute: 810 },
  { period: 6, name: "第 6 節", startMinute: 820, endMinute: 870 },
  { period: 7, name: "第 7 節", startMinute: 880, endMinute: 930 },
  { period: 8, name: "第 8 節", startMinute: 940, endMinute: 990 },
  { period: 9, name: "第 9 節", startMinute: 1000, endMinute: 1050 },
  { period: 10, name: "第 10 節", startMinute: 1060, endMinute: 1110 },
  { period: 11, name: "第 11 節", startMinute: 1115, endMinute: 1165 },
  { period: 12, name: "第 12 節", startMinute: 1170, endMinute: 1220 },
  { period: 13, name: "第 13 節", startMinute: 1225, endMinute: 1275 },
  { period: 14, name: "第 14 節", startMinute: 1280, endMinute: 1330 },
];

const ROW_HEIGHT = 104;

export function TimetableClient({
  plan,
}: {
  plan: ExportPlan & { assessment: { totalCredits: number; errors: string[]; warnings: string[] } };
}) {
  const [view, setView] = useState<"week" | "list">("week");
  const [showFreeSlots, setShowFreeSlots] = useState(true);
  const [selectedWeek,setSelectedWeek]=useState(0);
  const [showLate,setShowLate]=useState(false);

  const rows = plan.items
    .flatMap((i) => i.course.meetings.filter(m=>selectedWeek===0||weeksOf(m).includes(selectedWeek)).map((m) => ({ course: i.course, meeting: m })))
    .sort((a, b) => a.meeting.weekday - b.meeting.weekday || a.meeting.startMinute - b.meeting.startMinute);
  const displayDays = [1,2,3,4,5,6,7];
  const visibleSlots=PERIOD_SLOTS.filter(slot=>showLate||slot.period<=12);

  type GridCell = { type: "skip" } | { type: "course"; rowSpan: number; items: typeof rows } | { type: "empty" };
  const gridCells: Record<number, GridCell[]> = {};
  for (const day of displayDays) {
    const dayRows = rows.filter((r) => r.meeting.weekday === day);
    const cells: GridCell[] = visibleSlots.map((slot) => {
      const matched = dayRows.filter((r) => periodsOf(r.meeting).some(p=>p.startMinute < slot.endMinute && p.endMinute > slot.startMinute));
      return matched.length > 0 ? { type: "course", rowSpan: 1, items: matched } : { type: "empty" };
    });
    let i = 0;
    while (i < cells.length) {
      const curr = cells[i];
      if (curr.type === "course") {
        const sig = curr.items.map((x) => `${x.course.id}-${x.meeting.id}`).join("|");
        let span = 1;
        while (i + span < cells.length) {
          const next = cells[i + span];
          if (next.type === "course" && next.items.map((x) => `${x.course.id}-${x.meeting.id}`).join("|") === sig) {
            cells[i + span] = { type: "skip" };
            span++;
            continue;
          }
          break;
        }
        curr.rowSpan = span;
        i += span;
      } else i++;
    }
    gridCells[day] = cells;
  }

  return (
    <div style={{ fontSize: "1.08rem" }}>
      <div className="timetable-controls"><label>檢視週次<select aria-label="檢視週次" value={selectedWeek} onChange={event=>setSelectedWeek(Number(event.target.value))}><option value={0}>全部週次</option>{Array.from({length:18},(_,i)=><option value={i+1} key={i}>第 {i+1} 週</option>)}</select></label><label><input type="checkbox" checked={showLate} onChange={event=>setShowLate(event.target.checked)}/>展開第 13–14 節</label></div><CalendarIntegrationNotice key={plan.id} icsHref={`/api/plans/${plan.id}/export?format=ics`}/>

      <div className="workspace-panel">
        <h2 style={{ fontSize: "1.45rem" }}>{plan.name}</h2>
        <p style={{ fontSize: "1.1rem" }}>
          {plan.term.name} · {plan.assessment.totalCredits} 學分 ·{" "}
          {plan.status === "confirmed" ? "本站模擬已確認" : "草稿方案"}
        </p>
        <p className="hint" style={{ fontSize: "0.98rem" }}>
          點擊課表上的空堂格子可直接搜尋該節次可選課程。
        </p>
        <div className="plan-actions print-hide">
          <button className="subtle-button" style={{ fontSize: "1.02rem" }} aria-pressed={view === "week"} onClick={() => setView("week")}>
            節次課表
          </button>
          <button className="subtle-button" style={{ fontSize: "1.02rem" }} aria-pressed={view === "list"} onClick={() => setView("list")}>
            清單視圖（適合手機）
          </button>
          {view === "week" && (
            <button
              className="subtle-button"
              style={{ fontSize: "1.02rem" }}
              aria-pressed={showFreeSlots}
              onClick={() => setShowFreeSlots((p) => !p)}
            >
              {showFreeSlots ? "隱藏空堂找課" : "顯示空堂找課"}
            </button>
          )}
          <button className="subtle-button" style={{ fontSize: "1.02rem" }} onClick={() => window.print()}>
            列印課表
          </button>
          <a className="subtle-button" style={{ fontSize: "1.02rem" }} href={`/api/plans/${plan.id}/export?format=ics`}>
            匯出 ICS
          </a>
          <a className="subtle-button" style={{ fontSize: "1.02rem" }} href={`/api/plans/${plan.id}/export?format=json`}>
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
        <Link className="print-hide" href={`/planner?plan=${plan.id}`} style={{ fontSize: "1.05rem" }}>
          ← 返回方案編輯
        </Link>
      </div>

      {view === "week" ? (
        <section className="workspace-panel" style={{ padding: "1rem", overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: "880px", borderCollapse: "collapse", tableLayout: "fixed", textAlign: "center" }}>
            <thead>
              <tr style={{ backgroundColor: "#f1f5f9", borderBottom: "2px solid #cbd5e1" }}>
                <th style={{ width: "148px", padding: "0.9rem 0.5rem", borderRight: "1px solid #cbd5e1", color: "#1e293b", fontSize: "1.12rem" }}>
                  節次／時間
                </th>
                {displayDays.map((day) => (
                  <th key={day} style={{ padding: "0.9rem 0.5rem", borderRight: "1px solid #e2e8f0", color: "#0f172a", fontSize: "1.18rem" }}>
                    星期{weekNames[day % 7]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleSlots.map((slot, rowIndex) => {
                const startStr = clock(slot.startMinute);
                const endStr = clock(slot.endMinute);
                return (
                  <tr
                    key={slot.period}
                    style={{
                      height: `${ROW_HEIGHT}px`,
                      borderBottom: slot.period === 4 || slot.period === 10 ? "3px solid #cbd5e1" : "1px solid #e2e8f0",
                    }}
                  >
                    <td style={{ padding: "0.65rem 0.45rem", backgroundColor: "#f8fafc", borderRight: "1px solid #cbd5e1", verticalAlign: "middle", height: `${ROW_HEIGHT}px` }}>
                      <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "1.12rem" }}>{slot.name}</div>
                      <div style={{ fontSize: "0.98rem", color: "#475569", marginTop: "0.2rem", fontWeight: 500 }}>
                        {startStr}~{endStr}
                      </div>
                    </td>
                    {displayDays.map((day) => {
                      const cell = gridCells[day][rowIndex];
                      if (cell.type === "skip") return null;
                      if (cell.type === "course") {
                        const spanHeight = cell.rowSpan * ROW_HEIGHT;
                        return (
                          <td
                            key={`${day}-${slot.period}`}
                            rowSpan={cell.rowSpan}
                            style={{ padding: "0.45rem", borderRight: "1px solid #e2e8f0", verticalAlign: "stretch", height: `${spanHeight}px`, backgroundColor: "#ecfdf5" }}
                          >
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", height: "100%", minHeight: `${spanHeight - 14}px`, textAlign: "left" }}>
                              {cell.items.map((item) => (
                                <div
                                  key={`${item.course.id}-${item.meeting.id}`}
                                  style={{
                                    flex: 1,
                                    display: "flex",
                                    flexDirection: "column",
                                    justifyContent: "center",
                                    padding: "0.8rem 0.9rem",
                                    borderRadius: "0.55rem",
                                    backgroundColor: "#d1fae5",
                                    borderLeft: "5px solid #0f766e",
                                    boxSizing: "border-box",
                                  }}
                                >
                                  <span style={{ display: "block", fontSize: "0.96rem", fontWeight: 600, color: "#0f766e", marginBottom: "0.3rem" }}>
                                    {clock(item.meeting.startMinute)}~{clock(item.meeting.endMinute)}
                                  </span>
                                  <Link href={`/courses/${item.course.id}`} style={{ display: "block", fontWeight: 700, fontSize: "1.18rem", color: "#064e3b", textDecoration: "none", lineHeight: 1.4 }}>
                                    {item.course.name}
                                  </Link>
                                  <span style={{ display: "block", fontSize: "0.98rem", color: "#047857", marginTop: "0.35rem", lineHeight: 1.35 }}>
                                    {item.meeting.room || "未列教室"} · {item.course.sourceTeachers || "未列教師"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        );
                      }
                      const searchUrl = `/courses?weekday=${day}&start=${encodeURIComponent(startStr)}&end=${encodeURIComponent(endStr)}`;
                      return (
                        <td key={`${day}-${slot.period}`} style={{ padding: "0.45rem", borderRight: "1px solid #e2e8f0", verticalAlign: "stretch", height: `${ROW_HEIGHT}px`, backgroundColor: "#ffffff" }}>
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
                              <span style={{ fontWeight: 700, fontSize: "1.05rem", color: "#0f766e" }}>+ 空堂</span>
                              <span style={{ fontSize: "0.92rem", marginTop: "0.2rem" }}>點此找課</span>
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
        <div className="timetable-list">
          {rows.map((row) => (
            <article className="timetable-course" key={`${row.course.id}-${row.meeting.id}`} style={{ fontSize: "1.05rem" }}>
              <span>
                {periodsOf(row.meeting)
                  .map((p) => `${clock(p.startMinute)}–${clock(p.endMinute)}`)
                  .join("、")}
              </span>
              <h3 style={{ fontSize: "1.2rem" }}>
                <Link href={`/courses/${row.course.id}`}>{row.course.name}</Link>
              </h3>
              <p>
                {row.meeting.campus}／{row.meeting.room}
              </p>
              <p>{row.course.sourceTeachers || "來源未列教師"}</p>
              <small style={{ fontSize: "0.95rem" }}>
                {row.course.credits} 學分 · 星期{weekNames[row.meeting.weekday % 7]}
              </small>
            </article>
          ))}
        </div>
      ) : (
        <section className="workspace-panel">
          <h2 style={{ fontSize: "1.35rem" }}>尚無排定時間的課程</h2>
          <p>請先加入課程，或參考下方未排定清單。</p>
        </section>
      )}

      <WalkingCheck courses={plan.items.map(i=>i.course)} week={selectedWeek} term={plan.term}/>
      <section className="workspace-panel">
        <h2 style={{ fontSize: "1.35rem" }}>尚未排定時間</h2>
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
    </div>
  );
}

export function RulesForm({
  userId,
  initial,
}: {
  userId: string;
  initial: { version: number; maxCredits: number; conflictMode: string; capacityMode: string; prerequisiteMode: string };
}) {
  const KEYS = storageKeys(userId);
  const [rules, setRules] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [stageName, setStageName] = useState("115-1 網路初選第一階段"),
    [openAt, setOpenAt] = useState(""),
    [windowMessage, setWindowMessage] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
    const saved = readStorage<EnrollWindowConfig | null>(KEYS.window, null);
    if (saved) {
      setStageName(saved.stageName || "115-1 網路初選第一階段");
      setOpenAt(saved.openAt || "");
    }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [KEYS.window]);

  function saveEnrollWindow() {
    const payload: EnrollWindowConfig = { stageName: stageName.trim(), openAt };
    writeStorage(KEYS.window, payload);
    setWindowMessage(
      openAt
        ? `已更新開放選課時間：${payload.stageName}（${formatDateTimeDisplay(openAt)}），僅保存在本瀏覽器、目前管理帳號；不會同步至學生帳號。`
        : "已清除開放選課時間限制。"
    );
    setTimeout(() => setWindowMessage(""), 4000);
  }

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
    <div style={{ fontSize: "1.05rem" }}>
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

      <div style={{ marginTop: "1.5rem", padding: "1.25rem", borderRadius: "0.75rem", backgroundColor: "#f8fafc", border: "1.5px solid #cbd5e1" }}>
        <h3 style={{ fontSize: "1.25rem", marginTop: 0, color: "#0f172a" }}>設定開放選課時間（學生端同步顯示）</h3>
        <p className="hint" style={{ fontSize: "0.98rem" }}>
          設定後，學生在「選課方案」頁面的一鍵加選課程區塊會直接顯示開放時間與即時狀態。
        </p>
        <div style={{ display: "grid", gap: "0.85rem", maxWidth: "480px", marginTop: "0.75rem" }}>
          <label style={{ fontSize: "1.02rem" }}>
            選課階段名稱
            <input
              type="text"
              value={stageName}
              onChange={(e) => setStageName(e.target.value)}
              placeholder="例如：115-1 網路初選第一階段"
              style={{ fontSize: "1.02rem" }}
            />
          </label>
          <label style={{ fontSize: "1.02rem" }}>
            開放選課日期與時間
            <input type="datetime-local" value={openAt} onChange={(e) => setOpenAt(e.target.value)} style={{ fontSize: "1.02rem" }} />
          </label>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <button type="button" className="button" onClick={saveEnrollWindow} style={{ fontSize: "1.02rem" }}>
              儲存開放選課時間
            </button>
            {openAt && (
              <button
                type="button"
                className="subtle-button"
                style={{ fontSize: "1.02rem" }}
                onClick={() => {
                  setOpenAt("");
                  window.localStorage.removeItem(KEYS.window);
                  setWindowMessage("已清除開放選課時間設定。");
                }}
              >
                清除時間
              </button>
            )}
          </div>
          {windowMessage && (
            <p className="form-success" role="status" style={{ fontSize: "1rem" }}>
              {windowMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
