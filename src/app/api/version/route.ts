import {connection,NextResponse} from 'next/server';
export async function GET(){
 await connection();
 const source=process.env.APP_VERSION;
 return NextResponse.json({sourceSha:source&&/^[a-f0-9]{40}$/.test(source)?source:null,mode:process.env.NODE_ENV==='production'?'production':'development'},{headers:{'Cache-Control':'no-store'}});
}
