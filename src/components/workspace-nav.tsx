'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
export function WorkspaceNav({role,adminScope}:{role:'STUDENT'|'TEACHER'|'ADMIN'|null;adminScope?:string}){
 const pathname=usePathname();
 const links=role==='ADMIN'?[['/','服務首頁','⌂'],['/admin/catalog','課程管理','課'],...(adminScope!=='COURSE'?[['/admin/accounts','帳號管理','人'],['/admin','校務管理','管']]:[['/admin/students','學生帳號','人']]),['/library','圖書查詢','書'],['/map','找教室','圖']]:role==='TEACHER'?[['/','服務首頁','⌂'],['/learning','我的課程','課'],['/review/leave','教師工作區','核'],['/library','圖書查詢','書'],['/map','找教室','圖'],['/calendar','行事曆','曆']]:[['/','服務首頁','⌂'],['/courses','選課與課表','課'],['/learning','我的課程','學'],['/leave','請假申請','假'],['/library','圖書查詢','書'],['/map','找教室','圖']];
 return <aside className="workspace-sidebar simple-sidebar"><nav aria-label="主要功能">{links.map(([href,label,icon])=><Link href={href} key={href} aria-current={pathname===href?'page':undefined} className={pathname===href?'nav-item nav-current':'nav-item'}><span className="nav-glyph" aria-hidden="true">{icon}</span>{label}</Link>)}</nav><div className="simple-account-links"><Link href="/calendar">行事曆</Link><Link href="/announcements">校園公告</Link><Link href="/notifications">通知</Link><Link href={role?'/profile':'/login'}>{role?'個人帳號':'登入'}</Link></div></aside>;
}
