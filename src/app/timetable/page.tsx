import Link from "next/link";
import {db} from "@/lib/db";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { pageActor } from "@/lib/page-auth";
import { listPlans,ownedPlan,planAssessment } from "@/lib/plans";
import { AppError } from "@/lib/security";
import { Workspace,LoadingPanel } from "@/components/workspace";
import { TimetableClient } from "@/components/planner-client";
async function Timetable({searchParams}:{searchParams:Promise<{plan?:string}>}){const actor=await pageActor();if(actor.role!=="STUDENT")return <Workspace title="模擬課表僅供學生使用" description="請以本站學生帳號查看自己的方案課表。"><Link href="/courses">探索模擬課程 →</Link></Workspace>;
 const query=await searchParams;const preference=await db.userPreference.findUnique({where:{userId:actor.id}});const preferred=preference?.preferredPlanId?await db.plan.findFirst({where:{id:preference.preferredPlanId,userId:actor.id},select:{id:true}}):null;const current=await db.plan.findFirst({where:{userId:actor.id,current:true},orderBy:{term:{startAt:"desc"}},select:{id:true}});const id=query.plan||current?.id||preferred?.id;if(!id){const plans=await listPlans(actor);return <Workspace title="選擇一份方案課表" description="課表來自你的本站選課方案，並非正式校務課表。"><section className="workspace-panel">{plans.length?<div className="quick-links">{plans.map(p=><Link key={p.id} href={`/timetable?plan=${p.id}`}>{p.name} · {p.assessment.totalCredits} 學分 →</Link>)}</div>:<><p>尚無方案。先建立方案並加入課程，就能產生模擬週課表。</p><Link className="button" href="/planner">建立方案</Link></>}</section></Workspace>;}
 let plan;try{plan=await ownedPlan(actor,id);}catch(e){if(e instanceof AppError&&e.status===404)notFound();throw e;}
 return <Workspace title="我的模擬週課表" description="以星期整理方案課程；可切換手機清單、列印或匯出。"><TimetableClient plan={{...plan,assessment:await planAssessment(plan)}}/></Workspace>;}
export default function Page(props:{searchParams:Promise<{plan?:string}>}){return <Suspense fallback={<LoadingPanel/>}><Timetable {...props}/></Suspense>;}
