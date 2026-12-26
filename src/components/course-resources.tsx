"use client";

import {BuildingGuide} from "./course-map-library-modal";
import Link from "next/link";
import { useId, useState } from "react";
import { formatReferralCourseList, integrationCapabilities, officialIntegrationLinks, type ReferralCourse } from "@/lib/integration-capabilities";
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

export type CourseResourceProps = {
  course: ReferralCourse & { rooms?: readonly string[]; sourceUrl?: string };
  textbook?: { title?: string; isbn?: string };
};

export function CourseResources({ course, textbook }: CourseResourceProps) {
  const [query, setQuery] = useState(textbook?.isbn?.trim() || textbook?.title?.trim() || "");
  const queryId = useId();
  const rooms = [...new Set((course.rooms || []).map(room => room.trim()).filter(Boolean))];
  return <section className={`workspace-panel ${styles.panel}`} aria-labelledby={`${queryId}-title`}>
    <div className={styles.heading}><div><p className={styles.eyebrow}>課程周邊資源</p><h2 id={`${queryId}-title`}>找到教室，也找到學習資源</h2></div><span className={styles.tag}>教室與圖書館</span></div>
    <div className={styles.resourceGrid}>
      <article className={styles.resourceCard}><span className={styles.icon} aria-hidden="true">教</span><h3>教室位置</h3><p>點選代碼查看已提供的資訊；未核實的位置會清楚標示。</p>
        <div className={styles.roomList}>{rooms.length ? rooms.map(room => <Link key={room} className="subtle-button" href={`/map?room=${encodeURIComponent(room)}`}>{room}・規劃路線</Link>) : <p className={styles.warning}>來源未提供教室代碼，請先向授課單位確認。</p>}</div>
        <a className={styles.external} href={officialIntegrationLinks.services} target="_blank" rel="noopener noreferrer">校方服務索引</a><BuildingGuide rooms={rooms}/>
      </article>
      <article className={styles.resourceCard}><span className={styles.icon} aria-hidden="true">書</span><h3>教材與館藏</h3><p>{textbook?.title ? `指定用書：${textbook.title}` : "公開課程快照沒有可確認的指定用書。可輸入書名或 ISBN 至官方入口查詢，版本仍須自行核對。"}</p>
        <label className={styles.label} htmlFor={queryId}>書名或 ISBN</label><input id={queryId} className={styles.input} value={query} maxLength={200} onChange={event => setQuery(event.target.value)} placeholder="例如：書名或 ISBN" />
        <Link className="button" href={`/library?q=${encodeURIComponent(query.trim()||course.name)}`}>站內查詢這本書</Link>
        <p className={styles.warning}>站內已整合圖書館公開書目查詢。即時借閱狀態尚待授權介面，不把未知顯示為0。</p>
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

export function CalendarIntegrationNotice({icsHref}:{icsHref?:string}) {
  const [status,setStatus]=useState<'ready'|'busy'|'guide'|'failed'>('ready');
  async function download() {
    if (!icsHref || status==='busy') return;
    setStatus('busy');
    try {
      const res=await fetch(icsHref,{cache:'no-store'});
      if(!res.ok || !res.headers.get('content-type')?.startsWith('text/calendar')) throw Error();
      const blob=await res.blob();
      if(!(await blob.text()).includes('BEGIN:VEVENT')) throw Error();
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download='北護試排課表.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      setStatus('guide');
    } catch {setStatus('failed');}
  }
  return <aside className={styles.calendar} aria-label="行事曆整合狀態">
    {icsHref?.startsWith('/api/plans/')&&<button className="subtle-button" disabled={status==='busy'} onClick={download}>
      {status==='busy'?'準備課表中…':'匯入 Google 日曆'}
    </button>}
    <span> 下載整學期 ICS，課表異動後需重新匯入。</span>
    {status==='guide'&&<div role="status">
      <p>請在電腦上開啟 Google 日曆，選取剛下載的「北護試排課表.ics」，選擇目標日曆後按「匯入」。建議另建試排日曆，避免重複匯入。</p>
      <a className={styles.external} href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noopener noreferrer">前往 Google 日曆匯入 ↗</a>
    </div>}
    {status==='failed'&&<p role="alert">無法取得行程。請確認登入狀態與已排定的上課時間，再試一次。</p>}
  </aside>;
}
