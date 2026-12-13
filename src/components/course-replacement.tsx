'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
type Preview = {
  planId: string; planVersion: number; previewToken: string;
  candidate: { id: string; name: string };
  conflicts: { courseId: string; name: string; intersections: { weekday: number; startMinute: number; endMinute: number; weeks: number[] }[] }[];
};
const time = (minutes: number) => `${Math.floor(minutes / 60)}`.padStart(2, '0') + ':' + `${minutes % 60}`.padStart(2, '0');
export function CourseReplacement({ courseId, planId, onSaved }: { courseId: string; planId: string; onSaved?: (version: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const router = useRouter();
  function close() { dialog.current?.close(); trigger.current?.focus(); }
  async function inspect() {
    setBusy(true); setError(''); setPreview(null); dialog.current?.showModal();
    try {
      const response = await fetch(`/api/plans/${encodeURIComponent(planId)}/replacement?courseId=${encodeURIComponent(courseId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? '無法取得最新衝堂預覽。');
      setPreview(result);
    } catch (error) { setError(error instanceof Error ? error.message : '預覽失敗。'); }
    finally { setBusy(false); }
  }
  async function confirm() {
    if (!preview || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/plans/${encodeURIComponent(preview.planId)}/replacement`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: preview.planVersion, courseId, previewToken: preview.previewToken }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? '替換未完成；原課表保留。');
      onSaved?.(result.plan.version); close(); router.refresh();
    } catch (error) { setError(error instanceof Error ? error.message : '替換失敗，請重新預覽。'); }
    finally { setBusy(false); }
  }
  return <>
    <button ref={trigger} type="button" className="subtle-button" disabled={!planId || busy} onClick={inspect}>查看衝堂並替換</button>
    <dialog className="replacement-dialog" ref={dialog} onCancel={() => trigger.current?.focus()} aria-labelledby="replacement-title">
      <div className="replacement-content"><p className="eyebrow">確認後才變更</p><h2 id="replacement-title">預覽課表替換</h2>
        <p>只調整你的本站試排，不代表正式選課。取消不會寫入；確認時會再次檢查版本。</p>
        {busy && <p role="status">正在核對最新課程與方案…</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {preview && <><h3>加入：{preview.candidate.name}</h3><p>試排版本 {preview.planVersion} · 以下列出全部衝突及重疊週次。</p>
          {preview.conflicts.length ? <ul>{preview.conflicts.map(item => <li key={item.courseId}><strong>{item.name}</strong><ul>{item.intersections.map((hit, index) => <li key={index}>星期{'日一二三四五六'[hit.weekday % 7]} {time(hit.startMinute)}–{time(hit.endMinute)}，第 {hit.weeks.join('、')} 週</li>)}</ul></li>)}</ul> : <p>沒有時段衝突，確認後會加入這門課。</p>}
          <p className="form-notice">確認將在同一筆交易中移除上述 {preview.conflicts.length} 門衝突課程並加入新課，任一步驟失敗都不變更原課表。</p>
        </>}
        <div className="replacement-actions"><button type="button" className="subtle-button" onClick={close} disabled={busy}>取消，保留原課表</button><button className="button" type="button" disabled={!preview || busy || !!error} onClick={confirm}>確認替換本站試排</button></div>
      </div>
    </dialog>
  </>;
}
