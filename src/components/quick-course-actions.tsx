'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {CourseReplacement} from './course-replacement';
export function QuickCourseActions({courseId,student,initialPlan,initialFavorite}:{courseId:string;student:boolean;initialPlan:{id:string;version:number}|null;initialFavorite:boolean}){const [plan,setPlan]=useState(initialPlan),[favorite,setFavorite]=useState(initialFavorite),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');const router=useRouter();
 async function call(path:string,method:string,body:unknown){const r=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error?.message??'操作失敗');return d;}
 async function add(){setBusy(true);setError('');try{const data=await call('/api/current-plan','POST',{courseId});setPlan({id:data.plan.id,version:data.plan.version});setMessage('已加入你的目前試排。');router.refresh();}catch(e){setError(e instanceof Error?e.message:'加入失敗');}finally{setBusy(false);}}
 return <><div className="quick-links">{student&&<button className="button" disabled={busy} onClick={()=>void add()}>{busy?'正在加入…':'加入我的試排'}</button>}{student&&plan&&<Link className="subtle-button" href={`/timetable?plan=${plan.id}`}>查看週課表</Link>}<button className="subtle-button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await call(`/api/courses/${courseId}/favorite`,'PUT',{favorite:!favorite});setFavorite(!favorite);}catch(e){setError(e instanceof Error?e.message:'收藏失敗');}finally{setBusy(false);}}}>{favorite?'取消收藏':'收藏課程'}</button></div>{student&&plan&&<CourseReplacement courseId={courseId} planId={plan.id} onSaved={version=>{setPlan({...plan,version});setMessage('試排已更新。');}}/>}{error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status">{message}</p>}<p className="hint">每個學期自動使用一份目前試排，既有其他方案保留在歷史方案。</p></>;
}
