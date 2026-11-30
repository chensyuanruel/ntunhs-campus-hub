import Link from "next/link";
import {Suspense} from "react";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {db} from "@/lib/db";
import {publicInclude} from "@/lib/public-catalog";
import {Workspace,LoadingPanel} from "@/components/workspace";
import {PublicSource,PublicSchedule} from "@/components/public-course-ui";
async function Course({params}:{params:Promise<{id:string}>}){await connection();const c=await db.publicCourse.findUnique({where:{id:(await params).id},include:publicInclude});if(!c)notFound();return <Workspace title={c.name} description="校方公開課表的本站快照。此頁保留來源欄位，課程異動請回校方公開查詢確認。"><Link className="back-link" href={`/courses/public?term=${c.term}`}>← 返回公開課表</Link><section className="workspace-panel"><PublicSource checked={c.import.verifiedAt}/><dl className="course-facts">{[["公開學期",c.import.termLabel],["課程全碼",c.code],["科目代號",c.subjectCode],["開課單位與學制",c.department],["年級與班組",`${c.grade} 年級 · ${c.classGroup}`],["班級",c.className],["教師",c.teachers],["學分",c.credits===null?"來源未公布":String(c.credits)],["課別",c.courseType],["來源公布上課人數",c.publishedCount===null?"來源未公布":`${c.publishedCount} 人（查核時點，非容量）`]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||"來源未公布"}</dd></div>)}</dl><h2>上課時間與教室（台北時間）</h2><PublicSchedule course={c} detail/><h2>校方原始備註</h2><p className="public-notes">{c.notes||"來源無備註。"}</p><p className="hint">原始備註僅供查核，不自動視為本站模擬選課規則。</p></section><section className="workspace-panel"><h2>公開資料使用範圍</h2><p>本頁保留公開原始資料；本站方案與 ICS 已依上課週次、各節時間及學校行事曆映射。請以校方最新公告與實際選課結果為準。</p><p>公開教師姓名不會取得本站教師權限。本站測試教師須另行指派。</p><Link className="button" href={`/courses/ntunhs-${c.term}-${c.code}`}>使用此公開課程規劃方案 →</Link></section></Workspace>;}
export default function Page(props:{params:Promise<{id:string}>}){return <Suspense fallback={<LoadingPanel/>}><Course {...props}/></Suspense>;}
