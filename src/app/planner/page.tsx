import Link from 'next/link';
import {Suspense} from 'react';
import {pageActor} from '@/lib/page-auth';
import {db} from '@/lib/db';
import {planInclude,planAssessment} from '@/lib/plans';
import {Workspace,LoadingPanel} from '@/components/workspace';
import {SimplePlanner} from '@/components/simple-planner';
async function Content({searchParams}:{searchParams:Promise<{term?:string}>}){const actor=await pageActor();if(actor.role!=='STUDENT')return <Workspace title="學生試排課表" description="請使用學生身分規劃自己的課表。"><Link href="/courses">查詢課程</Link></Workspace>;const {term:termId}=await searchParams;const terms=await db.term.findMany({where:{active:true,courses:{some:{active:true}}},orderBy:{startAt:'desc'}});const term=terms.find(t=>t.id===termId)??terms[0];const plan=term?await db.plan.findFirst({where:{userId:actor.id,termId:term.id,current:true},include:planInclude}):null;return <Workspace title="我的試排課表" description="直接加入課程，每學期一份目前試排。"><div className="quick-links">{terms.length>1&&terms.map(t=><a key={t.id} href={`/planner?term=${t.id}`} aria-current={t.id===term.id?'page':undefined}>{t.name}</a>)}</div><SimplePlanner key={term?.id??'none'} initial={plan?{...plan,assessment:await planAssessment(plan)}:null} termName={term?.name??'尚無開課學期'}/></Workspace>;}
export default function Page(props:{searchParams:Promise<{term?:string}>}){return <Suspense fallback={<LoadingPanel/>}><Content {...props}/></Suspense>;}
