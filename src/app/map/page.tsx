import {Suspense} from 'react';
import {Workspace,LoadingPanel} from '@/components/workspace';
import {CampusNavigator} from '@/components/campus-navigator';
async function Content({searchParams}:{searchParams:Promise<{room?:string;from?:string}>}){const {room,from}=await searchParams;return <Workspace title="找教室與路線" description="選擇教室或建物，查看校本部步行路線與模擬動畫。"><CampusNavigator initialRoom={room??''} initialFromRoom={from??''}/></Workspace>;}
export default function Page(props:{searchParams:Promise<{room?:string;from?:string}>}){return <Suspense fallback={<LoadingPanel/>}><Content {...props}/></Suspense>;}
