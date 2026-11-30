"use client";
import Link from "next/link";
export default function ErrorPage({reset}:{reset:()=>void}){return <main id="main" className="wrap workspace-panel"><h1 className="workspace-title">暫時無法載入</h1><p>請確認本機資料庫已完成初始化，再重新嘗試。你的已儲存資料不會因此刪除。</p><button className="button" onClick={reset}>重新載入</button> <Link href="/">返回首頁</Link></main>;}
