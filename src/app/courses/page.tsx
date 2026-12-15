import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import {currentActor} from '@/lib/http';
import {AppError} from '@/lib/security';
import { catalog, catalogOptions, querySchema } from '@/lib/catalog';
import { SmartCatalog } from '@/components/smart-catalog';
import { Workspace, LoadingPanel } from '@/components/workspace';
export const metadata={title:'智慧課程查詢 | NTUNHS Campus Hub'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
async function Courses({searchParams}:Props){
 await connection();const raw=await searchParams;const values=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,Array.isArray(value)?value[0]:value]));
 const parsed=querySchema.safeParse(values);
 if(!parsed.success)return <Workspace title="請調整查詢條件" description="時間、頁碼或篩選值格式不正確。"><p className="form-error">{parsed.error.issues[0]?.message??'請確認時間及空堂篩選條件。'}</p><Link className="button" href="/courses">清除篩選</Link></Workspace>;
 let actor;try{actor=await currentActor();}catch(e){if(!(e instanceof AppError&&e.status===401))throw e;}
 const [result,options]=await Promise.all([catalog({...parsed.data,catalogVersion:''}),catalogOptions()]);
 return <Workspace title="探索課程目錄" description="用關鍵字找到方向，用空堂找出可能。公開快照與本站維護資料分別標示；試排只存於本站，不代表正式選課。"><div className="catalog-tabs"><Link href="/courses/public">校方公開課表</Link><span aria-current="page">智慧課程查詢</span></div><div className="quick-links"><Link href="/planner">我的選課方案</Link><Link href="/timetable">模擬週課表</Link></div><SmartCatalog key={actor?.id??'guest'} student={actor?.role==='STUDENT'} initial={JSON.parse(JSON.stringify(result))} options={JSON.parse(JSON.stringify(options))}/></Workspace>;
}
export default function Page(props:Props){return <Suspense fallback={<LoadingPanel/>}><Courses {...props}/></Suspense>;}
