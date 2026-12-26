import {XMLParser,XMLValidator} from 'fast-xml-parser';
import {AppError} from './security';
export const LIBRARY_ORIGIN='https://ntunhs.ent.sirsi.net';
export type LibraryBook={id:string;title:string;description:string;sourceUrl:string;availability:'UNKNOWN'};
const decode=(value:string)=>value.replace(/&#(\d+);|&#x([a-f0-9]+);|&(amp|lt|gt|quot|apos|nbsp);/gi,(_,decimal,hex,named)=>{if(decimal||hex){const n=parseInt(decimal||hex,decimal?10:16);return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';}return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '} as Record<string,string>)[named.toLowerCase()]??'';});
function clean(raw:unknown){const s=typeof raw==='string'?raw:raw&&typeof raw==='object'?'#text'in raw?String(raw['#text']):'':'';return decode(decode(s)).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();}
export function parseLibraryFeed(raw:string):LibraryBook[]{
 if(raw.length>1500000||/<!DOCTYPE|<!ENTITY/i.test(raw))throw new AppError(502,'INVALID_LIBRARY_FEED','館藏來源格式無法驗證。');
 const end=raw.indexOf('</feed>');if(end<0)throw new AppError(502,'INVALID_LIBRARY_FEED','館藏服務暫時沒有回傳有效書目。');
 // The public provider appends browser scripts after its Atom document. None are executed or relayed.
 const xml=raw.slice(0,end+7);if(XMLValidator.validate(xml)!==true)throw new AppError(502,'INVALID_LIBRARY_FEED','館藏書目格式不正確。');
 const parsed=new XMLParser({ignoreAttributes:false,processEntities:false}).parse(xml);const entries=parsed.feed?.entry??[];
 return (Array.isArray(entries)?entries:[entries]).slice(0,300).flatMap((entry)=>{
  const id=String(entry.id??'');if(!/^ent:\/\/SD_ILS\/0\/SD_ILS:\d+$/.test(id))return [];
  const title=clean(entry.title).replace(/^題名\s*/,'').slice(0,400);if(!title)return [];
  return [{id:id.split(':').at(-1)!,title,description:clean(entry.content).slice(0,1400),sourceUrl:`${LIBRARY_ORIGIN}/client/zh_TW/lib/search/detailnonmodal?d=${encodeURIComponent(id)}`,availability:'UNKNOWN' as const}];
 });
}
const saved=new Map<string,{expires:number;books:LibraryBook[];checkedAt:string}>();
const pending=new Map<string,Promise<{books:LibraryBook[];checkedAt:string}>>();
export async function searchLibrary(input:string){
 const q=input.normalize('NFKC').trim();if(q.length<1||q.length>100)throw new AppError(422,'LIBRARY_QUERY','請輸入1至100字的書名、作者或ISBN。');
 const cached=saved.get(q);if(cached&&cached.expires>Date.now())return {...cached,cached:true};
 const running=pending.get(q);if(running)return {...await running,cached:true};
 const task=(async()=>{const response=await fetch(`${LIBRARY_ORIGIN}/client/rss/hitlist/lib/qu=${encodeURIComponent(q)}&te=ILS`,{redirect:'error',signal:AbortSignal.timeout(15000),cache:'no-store'});if(!response.ok)throw new AppError(502,'LIBRARY_UNAVAILABLE','圖書館查詢暫時無法連線，請稍後重試。');
 const reader=response.body?.getReader();if(!reader)throw new AppError(502,'LIBRARY_UNAVAILABLE','館藏回應為空。');const chunks:Uint8Array[]=[];let bytes=0;try{for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1500000)throw new AppError(502,'LIBRARY_TOO_LARGE','館藏回應過大，請縮小關鍵字。');chunks.push(value);}}finally{await reader.cancel();}
 const books=parseLibraryFeed(Buffer.concat(chunks).toString('utf8')),checkedAt=new Date().toISOString();saved.set(q,{expires:Date.now()+60000,books,checkedAt});while(saved.size>30)saved.delete(saved.keys().next().value!);return {books,checkedAt};})();pending.set(q,task);
 try{return {...await task,cached:false};}finally{pending.delete(q);}
}
