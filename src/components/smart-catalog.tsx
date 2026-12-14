'use client';
import Link from 'next/link';
import {periodsOf} from '@/lib/course-time';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { catalog, catalogOptions, CourseQuery } from '@/lib/catalog';
import { COURSE_PERIODS, parseFreeSlots } from '@/lib/course-search';
import styles from './smart-catalog.module.css';
import {CatalogPlanPanel,useCatalogPlanning} from './catalog-planning';

type Jsonify<T> = T extends Date ? string : T extends Array<infer U> ? Jsonify<U>[] : T extends object ? {[K in keyof T]:Jsonify<T[K]>} : T;
type Result = Jsonify<Awaited<ReturnType<typeof catalog>>>;
type Options = Jsonify<Awaited<ReturnType<typeof catalogOptions>>>;
const weekdays = ['一','二','三','四','五','六','日'];
const clock = (n:number) => `${Math.floor(n/60)}`.padStart(2,'0')+':'+`${n%60}`.padStart(2,'0');
const paramsFor = (query:CourseQuery) => {const params=new URLSearchParams();for(const [key,value] of Object.entries(query))if(value!==''&&!(key==='page'&&value===1))params.set(key,String(value));return params;};

export function SmartCatalog({initial,options,student=false}:{initial:Result;options:Options;student?:boolean}) {
 const planning=useCatalogPlanning(student);const [comparison,setComparison]=useState<Result['courses']>([]),[comparisonMessage,setComparisonMessage]=useState('');
 const [result,setResult]=useState(initial),[filters,setFilters]=useState(initial.query),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [draftSlots,setDraftSlots]=useState<string[]>(()=>parseFreeSlots(initial.query.freeSlots)),[latePeriods,setLatePeriods]=useState(()=>parseFreeSlots(initial.query.freeSlots).some(s=>Number(s.split(':')[1])>12)),[slotError,setSlotError]=useState('');
 const sequence=useRef(0),controller=useRef<AbortController|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>()=>{sequence.current++;controller.current?.abort();if(timer.current)clearTimeout(timer.current);},[]);
 function invalidate(){sequence.current++;controller.current?.abort();if(timer.current)clearTimeout(timer.current);}
 async function load(next:CourseQuery){
  invalidate();const requestId=sequence.current;const abort=new AbortController();controller.current=abort;setBusy(true);setError('');
  try{
   const query={...next,catalogVersion:''};const response=await fetch(`/api/courses?${paramsFor(query)}`,{signal:abort.signal,cache:'no-store'});const body=await response.json();
   if(requestId!==sequence.current||abort.signal.aborted)return;
   if(!response.ok)throw new Error(body.error?.message??'查詢失敗，請稍後重試。');
   if(body.catalogVersion!==result.catalogVersion){setComparison([]);setComparisonMessage('目錄已更新，比較清單已清空，請重新選取最新課程。');}setResult(body);setFilters(body.query);window.history.replaceState(null,'',`/courses?${paramsFor(body.query)}`);
  }catch(e){if(requestId===sequence.current&&!abort.signal.aborted)setError(e instanceof Error?e.message:'查詢失敗，請重試。');}
  finally{if(requestId===sequence.current)setBusy(false);}
 }
 function change<K extends keyof CourseQuery>(key:K,value:CourseQuery[K],instant=false){const next={...filters,[key]:value,page:1,catalogVersion:''};invalidate();setFilters(next);timer.current=setTimeout(()=>void load(next),instant?0:300);}
 function submit(e:FormEvent){e.preventDefault();void load({...filters,page:1});}
 function clear(){const next={...initial.query,q:'',termId:'',departmentId:'',grade:'',weekday:'',start:'',end:'',credits:'',kind:'',available:'',sort:'code',freeOnly:'',freeSlots:'',catalogVersion:'',page:1} as CourseQuery;setFilters(next);void load(next);}
 function openAvailability(){setDraftSlots(parseFreeSlots(filters.freeSlots));setSlotError('');dialog.current?.showModal();}
 function applyAvailability(){if(!draftSlots.length){setSlotError('請先勾選至少一個空堂格。');return;}const next={...filters,freeOnly:'1' as const,freeSlots:parseFreeSlots(draftSlots.join(',')).join(','),page:1,catalogVersion:''};setFilters(next);dialog.current?.close();void load(next);}
 const activeSlots=parseFreeSlots(filters.freeSlots).length;

 const detailUrl=(id:string)=>`/courses/${encodeURIComponent(id)}?catalogVersion=${encodeURIComponent(result.catalogVersion)}`;
 return <div className={styles.catalog}>
  <section className={styles.searchPanel} aria-label="搜尋與篩選課程">
   <div className={styles.panelHeading}><div><span className={styles.kicker}>課程探索</span><h2>把適合的課，放進你的學期</h2></div><span className={styles.version}>目錄已驗證版本</span></div>
   <form method="get" action="/courses" onSubmit={submit}>
    <div className={styles.primaryFilters}>
     <label className={styles.keyword}>關鍵字<input name="q" value={filters.q} onChange={e=>change('q',e.target.value)} placeholder="課名、課號或教師" maxLength={100} list="course-suggestions" autoComplete="off"/><datalist id="course-suggestions">{result.query.q===filters.q&&result.suggestions.map(s=><option key={s.id} value={s.name}/>)}</datalist></label>
     <label>學期<select name="termId" value={filters.termId} onChange={e=>change('termId',e.target.value,true)}><option value="">所有學期</option>{options.terms.map(term=><option key={term.id} value={term.id}>{term.name}</option>)}</select></label>
     <button type="submit" className="button">查詢課程</button>
    </div>
    <div className={styles.filterBar}><button type="button" className={styles.availabilityButton} onClick={openAvailability}>依空堂找課{filters.freeOnly==='1'?` · ${activeSlots} 格`:''}</button><button type="button" className={styles.textButton} onClick={clear}>清除篩選</button><p>少一個字、記錯一個字，也能找到相近課名。</p></div>
    <div className={styles.advanced}><h3>篩選條件</h3><div className={styles.advancedGrid}>
     <label>開課系所<select name="departmentId" value={filters.departmentId} onChange={e=>change('departmentId',e.target.value,true)}><option value="">所有系所</option>{options.departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
     <label>年級<select name="grade" value={filters.grade} onChange={e=>change('grade',e.target.value as CourseQuery['grade'],true)}><option value="">所有年級</option>{[1,2,3,4].map(n=><option key={n} value={n}>{n} 年級</option>)}</select></label>
     <label>星期<select name="weekday" value={filters.weekday} onChange={e=>change('weekday',e.target.value as CourseQuery['weekday'],true)}><option value="">所有星期</option>{weekdays.map((day,i)=><option key={day} value={i+1}>星期{day}</option>)}</select></label>
     <label>時段起點<input type="time" name="start" value={filters.start} onChange={e=>change('start',e.target.value,true)}/></label>
     <label>時段終點<input type="time" name="end" value={filters.end} onChange={e=>change('end',e.target.value,true)}/></label>
     <label>學分<select name="credits" value={filters.credits} onChange={e=>change('credits',e.target.value as CourseQuery['credits'],true)}><option value="">所有學分</option>{Array.from({length:11},(_,n)=><option key={n} value={n}>{n} 學分</option>)}</select></label>
     <label>必選修<select name="kind" value={filters.kind} onChange={e=>change('kind',e.target.value as CourseQuery['kind'],true)}><option value="">所有類型</option><option value="required">必修</option><option value="elective">選修</option></select></label>
     <label>名額<select name="available" value={filters.available} onChange={e=>change('available',e.target.value as CourseQuery['available'],true)}><option value="">全部課程</option><option value="1">僅已知尚有名額</option></select></label>
    </div><p className={styles.help}>時間條件尋找有交集的課程；空堂篩選則要求每一段授課都符合。容量未公布的課程不會被當作有名額。</p></div>
   </form>
   {filters.freeOnly==='1'&&<div className={styles.applied}><span>已套用 {activeSlots} 格空堂 · 所有時段必須符合</span><button type="button" onClick={()=>{const next={...filters,freeOnly:'' as const,freeSlots:'',page:1};setFilters(next);void load(next);}}>取消空堂篩選</button></div>}
  </section>
  {error&&<div className={styles.error} role="alert">{error}<button type="button" onClick={()=>void load(filters)}>重新查詢</button></div>}
  <div className={student?styles.plannerLayout:undefined}><section aria-label="查詢結果" aria-busy={busy}>
   <div className={styles.resultHeading}><div><h2>找到 {result.total} 門課程</h2><p role="status">{busy?'正在查詢最新課程…':`第 ${result.page}／${result.totalPages} 頁 · 完全匹配優先，相近課名接續排列`}</p></div><label>排序<select name="sort" value={filters.sort} onChange={e=>change('sort',e.target.value as CourseQuery['sort'],true)}><option value="code">課號</option><option value="name">課名</option><option value="credits-asc">學分少到多</option><option value="credits-desc">學分多到少</option></select></label></div>
   {result.query.freeOnly==='1'&&<aside className={styles.availabilityNote}><strong>空堂比對結果</strong><p>已排除 {result.availability.excludedOutside} 門含其他時段的課程，以及 {result.availability.excludedUnknown} 門時段／週次未確認的課程。</p>{!!result.availability.reasons.length&&<details><summary>查看排除原因範例</summary><ul>{result.availability.reasons.map(item=><li key={item.id}>{item.name}：{item.reason}</li>)}</ul></details>}</aside>}
   {result.courses.length?<div className={styles.results}>{result.courses.map(course=><article className={`catalog-card ${styles.card}`} key={course.id}>
    <div className={styles.cardTop}><span>{course.code} · {course.sourceKind==='PUBLIC'?'公開快照':'本站維護'}</span><span className={course.required?styles.required:styles.elective}>{course.required?'必修':'選修'}</span></div>
    <h2><Link href={detailUrl(course.id)}>{course.name}</Link></h2><p className={styles.cardMeta}>{course.department.name} · {course.grade} 年級 · {course.credits} 學分</p><p>{course.sourceTeachers||'來源未列教師'} · {course.term.name}</p>
    <div className={styles.meetings}>{course.meetings.length?course.meetings.map(meeting=><p key={meeting.id}>星期{weekdays[meeting.weekday-1]} {periodsOf(meeting).map(p=>`${clock(p.startMinute)}–${clock(p.endMinute)}`).join("、")}<span>{meeting.room} · {course.sourceWeeks||'週次待確認'}</span></p>):<p>時間未定，無法檢查衝堂</p>}</div>
    <div className={styles.cardActions}>{student&&<button type="button" disabled={planning.busy} onClick={()=>void planning.add(course.id)}>加入目前試排</button>}<button type="button" aria-pressed={comparison.some(c=>c.id===course.id)} onClick={()=>{if(comparison.some(c=>c.id===course.id)){setComparison(comparison.filter(c=>c.id!==course.id));setComparisonMessage('');}else if(comparison.length<3){setComparison([...comparison,course]);setComparisonMessage('');}else setComparisonMessage('一次最多比較3門課，請先移除一門。');}} aria-label={`比較${course.name}`}>{comparison.some(c=>c.id===course.id)?'移出比較':'加入比較'}</button></div>
    <div className={styles.cardBottom}><span>{course.capacity===null?'來源未公布容量':`人數 ${course.selectedCount??'未公布'}／${course.capacity}`}</span><Link href={detailUrl(course.id)}>查看課程與加入方案</Link></div>
   </article>)}</div>:<div className={styles.empty}><h3>沒有符合條件的課程</h3><p>試著減少條件；若使用空堂篩選，請加入課程的所有時段。</p><button type="button" className="button" onClick={clear}>清除篩選</button></div>}
   <nav className={styles.pagination} aria-label="課程分頁"><button type="button" disabled={busy||result.page===1} onClick={()=>void load({...filters,page:result.page-1})}>上一頁</button><span>{result.page} / {result.totalPages}</span><button type="button" disabled={busy||result.page===result.totalPages} onClick={()=>void load({...filters,page:result.page+1})}>下一頁</button></nav>
   <p className={styles.sourceNote}>直接查詢本地已發布目錄，不依賴外部索引。版本：<code>{result.catalogVersion}</code>。公開快照不等於即時選課名額。</p>
  </section>{student&&<CatalogPlanPanel planning={planning} termId={filters.termId||planning.lastTermId||result.courses[0]?.termId||options.terms.at(-1)?.id||''}/>}</div>
  {comparisonMessage&&<p aria-live="polite">{comparisonMessage}</p>}
  {!!comparison.length&&<section className="workspace-panel" aria-label="課程比較"><div className="results-heading"><h2>課程比較（{comparison.length}／3）</h2><button type="button" onClick={()=>setComparison([])}>清空比較</button></div><p>比較目前發布版本的實際欄位，未公布的容量不推估。</p><div className="table-scroll"><table><thead><tr><th>比較項目</th>{comparison.map(c=><th key={c.id}><Link href={detailUrl(c.id)}>{c.name}</Link></th>)}</tr></thead><tbody>{[['課號',(c:Result['courses'][number])=>c.code],['學分',(c:Result['courses'][number])=>String(c.credits)],['類型',(c:Result['courses'][number])=>c.required?'必修':'選修'],['教師',(c:Result['courses'][number])=>c.sourceTeachers||'來源未列'],['時間／教室',(c:Result['courses'][number])=>c.meetings.map(m=>`週${weekdays[m.weekday-1]} ${clock(m.startMinute)}–${clock(m.endMinute)} ${m.room}`).join('／')||'未排定'],['容量',(c:Result['courses'][number])=>c.capacity===null?'來源未公布':String(c.capacity)]].map(([label,value])=><tr key={String(label)}><th>{String(label)}</th>{comparison.map(c=><td key={c.id}>{typeof value==='function'?value(c):''}</td>)}</tr>)}</tbody></table></div></section>}
  <dialog ref={dialog} className={styles.dialog} aria-labelledby="availability-heading"><div className={styles.dialogHeader}><div><span className={styles.kicker}>反向查詢</span><h2 id="availability-heading">選出你可以上課的空堂</h2></div><button type="button" aria-label="關閉空堂面板" onClick={()=>dialog.current?.close()}>關閉</button></div><p>只有全部授課時段都落在勾選格內的課程才會出現。</p><div className={styles.dialogTools}><label><input type="checkbox" checked={latePeriods} onChange={e=>setLatePeriods(e.target.checked)}/>顯示第 13–14 節</label><button type="button" onClick={()=>setDraftSlots([])}>清除空堂</button><span>已勾選 {draftSlots.length} 格</span></div>
   <div className={styles.gridScroll} role="region" aria-label="可水平捲動的空堂選擇表" tabIndex={0}><table className={styles.slotGrid}><caption className={styles.srOnly}>星期一至星期日的可用節次</caption><thead><tr><th scope="col">節次</th>{weekdays.map(day=><th scope="col" key={day}>星期{day}</th>)}</tr></thead><tbody>{COURSE_PERIODS.filter(slot=>latePeriods||slot.period<=12).map(slot=><tr key={slot.period}><th scope="row">第 {slot.period} 節<small>{clock(slot.startMinute)}</small></th>{weekdays.map((day,index)=>{const key=`${index+1}:${slot.period}`,checked=draftSlots.includes(key);return <td key={day}><label className={checked?styles.selectedCell:styles.cell}><input type="checkbox" aria-label={`星期${day}第${slot.period}節`} checked={checked} onChange={()=>{setDraftSlots(values=>checked?values.filter(value=>value!==key):[...values,key]);setSlotError('');}}/><span aria-hidden="true">{checked?'可上課':'選取'}</span></label></td>;})}</tr>)}</tbody></table></div>
   {slotError&&<p className={styles.error} role="alert">{slotError}</p>}<div className={styles.dialogFooter}><button type="button" onClick={()=>dialog.current?.close()}>取消</button><button type="button" className="button" onClick={applyAvailability}>套用空堂</button></div>
  </dialog>
 </div>;
}
