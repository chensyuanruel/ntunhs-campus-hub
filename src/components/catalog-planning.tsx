'use client';
import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';
import type {listPlans} from '@/lib/plans';
type Jsonify<T>=T extends Date?string:T extends (infer U)[]?Jsonify<U>[]:T extends object?{[K in keyof T]:Jsonify<T[K]>}:T;
type Plan=Jsonify<Awaited<ReturnType<typeof listPlans>>[number]>;
export function useCatalogPlanning(student:boolean){
 const [plans,setPlans]=useState<Plan[]>([]),[ready,setReady]=useState(!student),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[lastTermId,setLastTermId]=useState('');
 const load=useCallback(async(signal?:AbortSignal)=>{const r=await fetch('/api/plans',{cache:'no-store',signal});const data=await r.json();if(!r.ok)throw Error(data.error?.message??'無法載入目前試排');return data.plans as Plan[];},[]);
 const refresh=useCallback(async()=>{try{const rows=await load();setPlans(rows);setReady(true);setError('');}catch(e){setError(e instanceof Error?e.message:'無法載入目前試排');setReady(true);}},[load]);
 useEffect(()=>{if(!student)return;const controller=new AbortController();void load(controller.signal).then(rows=>{if(!controller.signal.aborted){setPlans(rows);setReady(true);setError('');}}).catch(e=>{if(!controller.signal.aborted){setError(e instanceof Error?e.message:'無法載入目前試排');setReady(true);}});return()=>controller.abort();},[student,load]);
 async function call(path:string,body:unknown,method='POST'){const r=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error?.message??'試排更新失敗');return data;}
 function saved(plan:Plan){setLastTermId(plan.termId);setPlans(rows=>[...rows.filter(p=>p.id!==plan.id),plan]);}
 async function add(courseId:string){if(busy)return;setBusy(true);setError('');try{const data=await call('/api/current-plan',{courseId});saved(data.plan);setMessage(`已加入${data.plan.term.name}的目前試排。`);}catch(e){setError(e instanceof Error?e.message:'加入失敗');}finally{setBusy(false);}}
 async function remove(plan:Plan,courseId:string){if(busy)return;setBusy(true);setError('');try{let version=plan.version;if(plan.status!=='draft'){const edited=await call(`/api/plans/${plan.id}`,{operation:'edit',version},'PATCH');version=edited.plan.version;saved(edited.plan);}const data=await call(`/api/plans/${plan.id}`,{operation:'remove',version,courseId},'PATCH');saved(data.plan);setMessage('已從目前試排移除，其他方案保留。');}catch(e){setError(e instanceof Error?e.message:'移除失敗');}finally{setBusy(false);}}
 return {plans,ready,busy,error,message,lastTermId,refresh,add,remove};
}
export function CatalogPlanPanel({planning,termId}:{planning:ReturnType<typeof useCatalogPlanning>;termId:string}){
 const plan=planning.plans.find(p=>p.current&&p.termId===termId);
 return <aside className="catalog-current-plan" aria-label="同頁目前試排"><div className="results-heading"><h2>我的目前試排</h2><button type="button" className="subtle-button" disabled={planning.busy} onClick={()=>void planning.refresh()}>重新載入</button></div><p>不用離開搜尋頁，加入或移除後立即更新。</p>{!planning.ready&&<p>正在載入本人試排…</p>}{planning.error&&<p role="alert" className="form-error">{planning.error}</p>}{planning.message&&<p aria-live="polite" className="form-success">{planning.message}</p>}
  {plan?<><p className="plan-credit-total"><strong>{plan.assessment.totalCredits}</strong> 學分 · {plan.items.length} 門</p><p>{plan.term.name}</p>{plan.assessment.errors.map(e=><p key={e} className="form-error">{e}</p>)}<div className="catalog-plan-items">{plan.items.map(item=><article key={item.id}><Link href={`/courses/${item.courseId}`}><strong>{item.course.name}</strong></Link><p>{item.course.credits} 學分 · {item.course.meetings.map(m=>`週${'一二三四五六日'[m.weekday-1]} ${m.room}`).join('／')}</p><button className="subtle-button" type="button" disabled={planning.busy} onClick={()=>void planning.remove(plan,item.courseId)} aria-label={`從目前試排移除${item.course.name}`}>移除</button></article>)}</div><Link className="button" href={`/timetable?plan=${plan.id}`}>查看完整週課表與步行檢查</Link></>:planning.ready&&<p>找到想上的課，按「加入目前試排」就能開始。</p>}<p className="hint"><Link href="/progress">查看學分進度</Link> · 試排未計入已取得學分。</p>
 </aside>;
}
