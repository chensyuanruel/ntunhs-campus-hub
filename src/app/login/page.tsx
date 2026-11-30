import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LoginForm } from "@/components/workspace-client";
import { LoadingPanel } from "@/components/workspace";
import { demoAllowed } from "@/lib/security";
export const metadata={title:"本站登入 | NTUNHS Campus Hub"};
async function LoginContent(){await connection();return <div className="wrap login-wrap"><main id="main"><Link className="back-link" href="/">← 返回首頁</Link><p className="eyebrow">WELCOME TO YOUR CAMPUS</p><h1 className="workspace-title">登入 Campus Hub</h1><p className="workspace-intro">使用本站測試身分，開始探索你的個人工作區。</p><section className="workspace-panel"><LoginForm demo={demoAllowed()}/></section></main></div>;}
export default function Login(){return <Suspense fallback={<LoadingPanel/>}><LoginContent/></Suspense>;}
