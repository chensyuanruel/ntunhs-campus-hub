import {connection,NextResponse} from 'next/server';
export async function GET(){
 await connection();
 const source=process.env.APP_VERSION;
 const headers=new Headers({'Cache-Control':'no-store'});
 const restartId=process.env.CAMPUS_RESTART_ID;
 if(restartId && /^[a-f0-9]{32}$/.test(restartId)) headers.set('X-Campus-Restart',restartId);
 return NextResponse.json({sourceSha:source&&/^[a-f0-9]{40}$/.test(source)?source:null,mode:process.env.NODE_ENV==='production'?'production':'development'},{headers});
}
