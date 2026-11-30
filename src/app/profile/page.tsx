import Link from "next/link";
import { Suspense } from "react";
import { pageActor } from "@/lib/page-auth";
import { ownProfile } from "@/lib/security";
import { Workspace,LoadingPanel } from "@/components/workspace";
import { ProfileForm } from "@/components/workspace-client";
async function Profile(){const actor=await pageActor();const profile=await ownProfile(actor,actor.id);return <Workspace title="個人中心" description="管理你的本站資料；不讀取或修改校方個人資料。"><section className="workspace-panel"><h2>個人資料與私人備註</h2><p><Link href="/preferences">偏好、本站密碼、資料匯出與刪除 →</Link></p><ProfileForm profile={profile}/></section></Workspace>;}
export default function Page(){return <Suspense fallback={<LoadingPanel/>}><Profile/></Suspense>;}
