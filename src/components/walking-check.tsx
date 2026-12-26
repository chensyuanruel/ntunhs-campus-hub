import Link from 'next/link';
import {walkingTransfers,type TransferCourse} from '@/lib/walking-transfers';
import type {TimeTerm} from '@/lib/course-time';

export function WalkingCheck({courses,week=0,term}:{courses:TransferCourse[];week?:number;term?:TimeTerm}){
 const rows=walkingTransfers(courses,week,term);const hasUnknown=courses.some(c=>c.scheduleVerified===false||c.meetings.some(m=>!m.weeksJson));
 return <section className="workspace-panel walking-check"><h2>換教室步行檢查</h2><p className="hint">依同週、同日的相鄰課程與真實步道路網估算。只計步道，不含樓層、出入口與即時施工；不以未核實教室猜測路線。</p>
  {hasUnknown&&<p className="form-notice">有課程週次尚未核實，未列入本次步行比對。</p>}{!rows.length?<p>目前已核實資料沒有同日相鄰的不同課程需要比對。</p>:<div className="walking-rows">{rows.map(row=><article key={row.key} className={`walking-row walking-${row.status.toLowerCase()}`}><div><strong>星期{'一二三四五六日'[row.weekday-1]} · {row.from} → {row.to}</strong><p>{row.fromRoom||'教室待定'} → {row.toRoom||'教室待定'} · 課間 {row.gapMinutes} 分鐘{row.walkMinutes!==null?` · 步道約 ${row.distance} 公尺／${row.walkMinutes} 分鐘`:''}</p><p>{row.reason}</p><small>適用第 {row.weeks.join('、')} 週</small></div>{row.walkMinutes!==null&&row.distance!==0&&<Link className="subtle-button" href={`/map?from=${encodeURIComponent(row.fromRoom)}&room=${encodeURIComponent(row.toRoom)}`}>查看這段路線</Link>}</article>)}</div>}
 </section>;
}
