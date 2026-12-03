import { Suspense } from "react";
import { pageActor } from "@/lib/page-auth";
import { db } from "@/lib/db";
import { listPlans,readRules } from "@/lib/plans";
import { Workspace,LoadingPanel } from "@/components/workspace";
import { PlannerClient } from "@/components/planner-client";
async function Planner({searchParams}:{searchParams:Promise<{plan?:string}>}){const actor=await pageActor();if(actor.role!=="STUDENT")return <Workspace title="選課方案僅供學生使用" description="教師與管理員可查閱公開模擬課程，不能代替學生修改私人方案。"><p className="workspace-panel">請登入本站學生帳號進行模擬。</p></Workspace>;
 const [plans,terms,rules,query]=await Promise.all([listPlans(actor),db.term.findMany({where:{active:true},select:{id:true,name:true},orderBy:{startAt:"asc"}}),readRules(),searchParams]);return <Workspace title="規劃你的模擬學期" description={`每份方案限一個學期；目前本站模擬上限 ${rules.maxCredits} 學分，可由管理員調整，非校方政策。`}><PlannerClient userId={actor.id} initialPlans={plans} terms={terms} initialSelected={query.plan}/></Workspace>;}
export default function Page(props:{searchParams:Promise<{plan?:string}>}){return <Suspense fallback={<LoadingPanel/>}><Planner {...props}/></Suspense>;}
