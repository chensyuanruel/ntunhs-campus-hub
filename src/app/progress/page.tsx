import Link from 'next/link';
import {Suspense} from 'react';
import {pageActor} from '@/lib/page-auth';
import {db} from '@/lib/db';
import {creditProgress} from '@/lib/credit-progress';
import {Workspace,LoadingPanel} from '@/components/workspace';
async function Content(){
 const actor=await pageActor();if(actor.role!=='STUDENT')return <Workspace title="學分進度供學生本人使用" description="請使用學生帳號查看自己的本站採認資料。"><Link href="/">回到首頁</Link></Workspace>;
 const [records,prefs,plan]=await Promise.all([db.completedCourse.findMany({where:{userId:actor.id},include:{course:true}}),db.userPreference.findUnique({where:{userId:actor.id}}),db.plan.findFirst({where:{userId:actor.id,current:true},include:{term:true,items:{include:{course:true}}},orderBy:{term:{startAt:'desc'}}})]);
 const result=creditProgress(records,plan?.items.map(i=>i.course)??[],prefs?.graduationTarget??128);
 return <Workspace title="我的學分進度" description="把已採認與試排分開，清楚看到目前還差多少。"><section className="workspace-panel credit-progress"><div><span className="eyebrow">本站獨立採認資料</span><h2>{result.earned} <small>／ {result.target} 學分</small></h2><progress aria-label="已採認學分占本站目標" max={result.target} value={Math.min(result.earned,result.target)}/><p>距離本站設定目標還差 <strong>{result.remaining}</strong> 學分。</p><Link href="/preferences">調整我的學分目標</Link></div><div className="credit-breakdown"><div><span>已採認必修</span><strong>{result.requiredEarned}</strong></div><div><span>已採認選修</span><strong>{result.electiveEarned}</strong></div><div><span>目前試排・尚未採認</span><strong>{result.plannedCredits}</strong></div></div><p className="hint">{plan?.term.name??'目前尚無試排'}。假設目前試排未重複的課程全部取得採認，還差 {result.ifRecognizedRemaining} 學分。試排、學習清單與作業分數均不計入已取得學分。</p><p className="form-notice">此處不是校方正式成績或畢業審查結論。目標由本人設定；未取得權威的系所／入學年度各類門檻，不會捏造GPA、排名或宣稱可以畢業。</p></section><section className="workspace-panel"><h2>已通過且採認的課程</h2>{result.records.length?<div className="table-scroll"><table><thead><tr><th>課程</th><th>類型</th><th>採認學分</th></tr></thead><tbody>{result.records.map(r=><tr key={r.courseId}><td>{r.course.name}</td><td>{r.course.required?'必修':'選修'}</td><td>{r.course.credits}</td></tr>)}</tbody></table></div>:<p>尚無已採認資料。資料須由系統管理員核對後登錄，未登錄不視為已完成。</p>}<Link href="/portfolio">查看學習歷程</Link></section></Workspace>;
}
export default function Page(){return <Suspense fallback={<LoadingPanel/>}><Content/></Suspense>;}
