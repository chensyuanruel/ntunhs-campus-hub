import {Suspense} from 'react';
import {Workspace,LoadingPanel} from '@/components/workspace';
import {LibrarySearch} from '@/components/library-search';
async function Content({searchParams}:{searchParams:Promise<{q?:string}>}){const {q}=await searchParams;return <Workspace title="圖書查詢" description="直接搜尋圖書館的真實書目，找到課程需要的學習資源。"><LibrarySearch initialQuery={q??''}/></Workspace>;}
export default function Page(props:{searchParams:Promise<{q?:string}>}){return <Suspense fallback={<LoadingPanel/>}><Content {...props}/></Suspense>;}
