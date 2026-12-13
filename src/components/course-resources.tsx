"use client";

import { useId, useRef, useState } from "react";
import { classroomDemonstration, formatReferralCourseList, integrationCapabilities, officialIntegrationLinks, type ReferralCourse } from "@/lib/integration-capabilities";
import styles from "./course-resources.module.css";

const capability = integrationCapabilities();

function CopyText({ text, label }: { text: string; label: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setMessage("已複製，請至校方入口核對。");
    } catch {
      setMessage("無法自動複製，請選取下方文字後複製。");
    }
  }
  return <div className={styles.copyBlock}>
    <button type="button" className="subtle-button" onClick={() => void copy()} disabled={!text.trim()}>{label}</button>
    <textarea className={styles.copyValue} aria-label={`${label}的文字內容`} value={text} readOnly rows={Math.min(7, Math.max(2, text.split("\n").length))} onFocus={event => event.currentTarget.select()} />
    {message && <p role="status" className={styles.status}>{message}</p>}
  </div>;
}

function ClassroomDialog({ room }: { room: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const preview = classroomDemonstration(room);
  function restoreFocus() { trigger.current?.focus(); }
  return <>
    <button ref={trigger} type="button" className={styles.roomButton} onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">{room}・查看位置</button>
    <dialog className={styles.dialog} ref={dialog} aria-labelledby={titleId} onClose={restoreFocus} onCancel={restoreFocus} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.dialogHeader}><div><span className={styles.tag}>{preview.available ? "需求文件示例" : "位置待核實"}</span><h3 id={titleId}>{preview.room} 教室資訊</h3></div><button type="button" className="subtle-button" onClick={() => dialog.current?.close()} aria-label="關閉教室資訊">關閉</button></div>
      {preview.available ? <>
        <p className={styles.warning}>{preview.warning}</p>
        <div className={styles.floor} role="img" aria-label="F601 互動示例：六樓走道、樓梯與示例教室的位置示意，非實際平面圖">
          <div className={styles.floorStairs}>樓梯<br /><small>示例</small></div><div className={styles.floorCorridor}>六樓走道（示例）</div><div className={styles.floorRoom}>F601<br /><small>示例教室</small></div>
        </div>
        <p className={styles.meta}>示例來源：{preview.source}；文件版次日期：{preview.documentVersionDate}。此日期不是校方地圖更新時間。</p>
      </> : <p className={styles.warning}>目前沒有 {preview.room} 的經核實樓層資料。請複製教室代碼，從校方服務索引查找校園地圖或向系所確認。</p>}
      <CopyText text={preview.room} label="複製教室代碼" />
      <a className={styles.external} href={officialIntegrationLinks.services} target="_blank" rel="noopener noreferrer">校方服務索引（查找校園地圖）</a>
    </dialog>
  </>;
}

export type CourseResourceProps = {
  course: ReferralCourse & { rooms?: readonly string[]; sourceUrl?: string };
  textbook?: { title?: string; isbn?: string };
};

export function CourseResources({ course, textbook }: CourseResourceProps) {
  const [query, setQuery] = useState(textbook?.isbn?.trim() || textbook?.title?.trim() || "");
  const queryId = useId();
  const rooms = [...new Set((course.rooms || []).map(room => room.trim()).filter(Boolean))];
  return <section className={`workspace-panel ${styles.panel}`} aria-labelledby={`${queryId}-title`}>
    <div className={styles.heading}><div><p className={styles.eyebrow}>課程周邊資源</p><h2 id={`${queryId}-title`}>找到教室，也找到學習資源</h2></div><span className={styles.tag}>第一階段・官方入口</span></div>
    <div className={styles.resourceGrid}>
      <article className={styles.resourceCard}><span className={styles.icon} aria-hidden="true">教</span><h3>教室位置</h3><p>點選代碼查看已提供的資訊；未核實的位置會清楚標示。</p>
        <div className={styles.roomList}>{rooms.length ? rooms.map(room => <ClassroomDialog key={room} room={room} />) : <p className={styles.warning}>來源未提供教室代碼，請先向授課單位確認。</p>}</div>
        <a className={styles.external} href={officialIntegrationLinks.services} target="_blank" rel="noopener noreferrer">校方服務索引</a>
      </article>
      <article className={styles.resourceCard}><span className={styles.icon} aria-hidden="true">書</span><h3>教材與館藏</h3><p>{textbook?.title ? `指定用書：${textbook.title}` : "公開課程快照沒有可確認的指定用書。可輸入書名或 ISBN 至官方入口查詢，版本仍須自行核對。"}</p>
        <label className={styles.label} htmlFor={queryId}>書名或 ISBN</label><input id={queryId} className={styles.input} value={query} maxLength={200} onChange={event => setQuery(event.target.value)} placeholder="例如：書名或 ISBN" />
        <CopyText text={query.trim()} label="複製館藏查詢值" />
        <p className={styles.warning}>館藏 API 尚未配置，借閱狀態未知；本站不顯示館藏數字或提供預約。</p>
        <a className={styles.external} href={officialIntegrationLinks.services} target="_blank" rel="noopener noreferrer">校方圖書與學習資源索引</a>
      </article>
    </div>
    <p className={styles.meta}>官方入口用途核對日期：2026-10-29。這不是即時館藏或地圖驗證結果；本站不接收學校帳密。</p>
  </section>;
}

export function FormalEnrollmentReferral({ courses, termName }: { courses: readonly ReferralCourse[]; termName?: string }) {
  const text = formatReferralCourseList(courses, termName);
  return <section className={`workspace-panel ${styles.panel}`} aria-labelledby="official-enrollment-referral-title">
    <div className={styles.heading}><div><p className={styles.eyebrow}>正式選課轉介</p><h2 id="official-enrollment-referral-title">預排完成後，至校方確認</h2></div><span className={styles.tag}>校方通道未啟用</span></div>
    <p>{capability.schoolEnrollment.reason}</p>
    <p className={styles.warning}>預排、模擬完成或下載清單都不等於正式加選成功。名額、資格及結果以校方系統為準。</p>
    {courses.length > 0 ? <CopyText text={text} label="複製預排課程清單" /> : <p className={styles.status}>目前尚無預排課程。請先完成自己的課表，再複製清單。</p>}
    <a className={styles.external} href={officialIntegrationLinks.enrollment} target="_blank" rel="noopener noreferrer">前往校方正式入口核對</a>
    <p className={styles.meta}>本區不提供送出鍵、不建立正式申請紀錄，也不產生校方參考號。</p>
  </section>;
}

export function CalendarIntegrationNotice({ icsHref }: { icsHref?: string }) {
  const localDownload = icsHref?.startsWith("/") && !icsHref.startsWith("//") ? icsHref : null;
  return <aside className={styles.calendar} aria-label="行事曆整合狀態"><strong>Google Calendar 尚未連結</strong><p>{capability.googleCalendar.reason}</p>{localDownload && <a className={styles.external} href={localDownload}>下載目前課表 ICS</a>}<p className={styles.meta}>下載 ICS 不需要提供 Google 密碼；授權同步尚未啟用，本站不會宣稱已同步。</p></aside>;
}
