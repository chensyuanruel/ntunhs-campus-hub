import { Suspense } from "react";
import { pageActor } from "@/lib/page-auth";
import { readRules } from "@/lib/plans";
import { Workspace,LoadingPanel } from "@/components/workspace";
import { RulesForm } from "@/components/planner-client";
async function Rules(){const actor=await pageActor();if(actor.role!=="ADMIN"||actor.adminScope==="COURSE")return <Workspace title="沒有管理員權限" description="403 · 模擬規則設定只開放管理員。"><p>學生不能修改伺服器的模擬規則。</p></Workspace>;return <Workspace title="本站選課模擬規則" description="調整本站測試參數，異動會留下稽核紀錄。"><section className="workspace-panel"><RulesForm userId={actor.id} initial={await readRules()}/></section></Workspace>;}
export default function Page(){return <Suspense fallback={<LoadingPanel/>}><Rules/></Suspense>;}
