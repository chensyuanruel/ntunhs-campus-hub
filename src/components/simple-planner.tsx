'use client';
import {CalendarIntegrationNotice, FormalEnrollmentReferral} from './course-resources';
import Link from 'next/link';
import {WalkingCheck} from './walking-check';
import {useState} from 'react';
import type {listPlans} from '@/lib/plans';
type Plan=Awaited<ReturnType<typeof listPlans>>[number];
export function SimplePlanner({initial,termName}:{initial:Plan|null;termName:string}){const [plan,setPlan]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');const [result,setResult]=useState<string[]>([]);
 async function simulate() {
   if(!plan || busy)return;
   setBusy(true);setError('');setResult([]);
   try {
     const response=await fetch('/api/plans/'+plan.id,{cache:'no-store'});
     if(!response.ok)throw Error('無法核對課表，請重新登入後再試。');
     const {plan:current}:{plan:Plan}=await response.json();
     if(current.version!==plan.version){setPlan(current);throw Error('課表已變更，請確認最新內容後再試。');}
     if(current.assessment.errors.length)throw Error(current.assessment.errors.join(' '));
     setResult(current.items.map(({course:c})=>c.name+' · '+(
       !c.active?'模擬未通過，課程已下架':
       c.capacity!==null&&c.selectedCount!==null&&c.selectedCount>=c.capacity?'模擬未通過，快照顯示額滿':
       !c.meetings.length?'時段未定，需人工確認':'模擬試排通過')));
   }catch(e){setError(e instanceof Error?e.message:'連線失敗，請重試。');}
   finally{setBusy(false);}
 }
 async function remove(courseId:string){if(!plan)return;setResult([]);setBusy(true);setError('');try{let version=plan.version;if(plan.status!=='draft'){const edited=await fetch(`/api/plans/${plan.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'edit',version})});const changed=await edited.json();if(!edited.ok)throw Error(changed.error?.message??'無法進入編輯');version=changed.plan.version;setPlan(changed.plan);}const response=await fetch(`/api/plans/${plan.id}`, {method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'remove',courseId,version})});const data=await response.json();if(!response.ok)throw Error(data.error?.message??'移除失敗');setPlan(data.plan);}catch(e){setError(e instanceof Error?e.message:'移除失敗');}finally{setBusy(false);}}
 return <><section className="workspace-panel"><div className="results-heading"><div><p className="eyebrow">{termName}</p><h2>我的目前試排</h2><p>{plan?`${plan.items.length} 門課程 · ${plan.assessment.totalCredits} 學分`:'搜尋一門課，按「加入我的試排」即可開始。'}</p></div><Link className="button" href="/courses">繼續找課程</Link></div>{error&&<p role="alert" className="form-error">{error}</p>}{plan?.assessment.errors.map(e=><p key={e} role="alert">{e}</p>)}{plan?.items.map(item=><article className="current-plan-row" key={item.id}><div><Link href={`/courses/${item.courseId}`}><h3>{item.course.name}</h3></Link><p>{item.course.code} · {item.course.credits} 學分 · {item.course.sourceTeachers||'教師待確認'}</p><p>{item.course.meetings.map(m=>`星期${'日一二三四五六'[m.weekday%7]} ${m.room}`).join('／')||'時段待確認'}</p></div><button className="subtle-button" disabled={busy} onClick={()=>void remove(item.courseId)}>移除</button></article>)}{!plan?.items.length&&<div className="planner-empty"><h3>先找到你想上的課</h3><p>不用先建立或挑選方案，系統會替你保留每學期一份目前試排。</p></div>}{!!plan?.assessment.warnings.length&&<p className="hint">{plan.assessment.warnings.join(' ')}</p>}{plan&&<div className="quick-links"><Link className="button" href={`/timetable?plan=${plan.id}`}>查看週課表</Link><a className="subtle-button" href={`/api/plans/${plan.id}/export?format=ics`}>下載行事曆</a>{!!plan.items.length&&<button className="button" disabled={busy||!!plan.assessment.errors.length} onClick={simulate}>一鍵模擬加選</button>}</div>}
 {!!result.length&&<div role="status"><h3>模擬結果 · 未送交校方</h3>{result.map((line,i)=><p key={i}>{line}</p>)}</div>}
 </section>
 {!!plan?.items.length&&<>
  <CalendarIntegrationNotice key={plan.id+plan.version} icsHref={`/api/plans/${plan.id}/export?format=ics`}/>
  <FormalEnrollmentReferral courses={plan.items.map(i=>i.course)} termName={termName}/>
 </>}{plan&&<WalkingCheck courses={plan.items.map(i=>i.course)} term={plan.term}/>}<p className="hint"><Link href="/planner/history">其他歷史方案與進階管理 →</Link> · 原方案均保留，不會因介面簡化而刪除。</p></>;
}
