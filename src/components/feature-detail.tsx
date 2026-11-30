import {Suspense} from 'react';
import Link from 'next/link';
import {connection} from 'next/server';
import {notFound} from 'next/navigation';
import {pageActor} from '@/lib/page-auth';
import {currentActor} from '@/lib/http';
import {AppError} from '@/lib/security';
import {db} from '@/lib/db';
import {resourceKinds,workspaceData} from '@/lib/workspace-data';
import {Workspace,LoadingPanel} from './workspace';
import {FeatureClient,type FeatureData} from './feature-client';
async function Content({view,params}:{view:string;params:Promise<{id:string}>}){await connection();const {id}=await params;let actor=null;if(Object.hasOwn(resourceKinds,view)){try{actor=await currentActor();}catch(e){if(!(e instanceof AppError&&e.status===401))throw e;}}else actor=await pageActor();let data:Awaited<ReturnType<typeof workspaceData>>|undefined;let denied='';try{data=actor?await workspaceData(view,actor):{resources:await db.campusResource.findMany({where:{id,kind:resourceKinds[view],published:true}}),favorites:[]};}catch(e){if(e instanceof AppError&&e.status===403)denied=e.message;else throw e;}if(denied)return <Workspace title="沒有此功能的權限" description="403 · 請使用符合角色的本站工作區。"><p>{denied}</p></Workspace>;if(!data)notFound();let selected:unknown=null,title='';if(Object.hasOwn(resourceKinds,view)){const row=data.resources?.find(r=>r.id===id);if(row){selected={...data,resources:[row]};title=row.title;}}else if(view==='portfolio'){const row=data.entries?.find(r=>r.id===id);if(row){selected={...data,entries:[row]};title=row.title;}}else if(view==='leave'){const row=data.requests?.find(r=>r.id===id);if(row){selected={...data,requests:[row]};title=`${row.type} · ${row.outcome}`;}}else if(view==='learning'){const row=data.learningCourses?.find(r=>r.id===id);if(row){selected={...data,learningCourses:[row],learningResources:data.learningResources?.filter(r=>r.category===id)};title=row.name;}}if(!selected)notFound();return <Workspace title={title} description="此頁只呈現這一筆內容；私人紀錄仍會驗證登入與擁有權。"><Link className="back-link" href={`/${view}`}>← 返回清單</Link><FeatureClient key={id} detail detailId={id} view={view} actor={actor} initial={JSON.parse(JSON.stringify(selected)) as FeatureData} now={new Date().toISOString()}/></Workspace>;}
export function FeatureDetail(props:{view:string;params:Promise<{id:string}>}){return <Suspense fallback={<LoadingPanel/>}><Content {...props}/></Suspense>;}
