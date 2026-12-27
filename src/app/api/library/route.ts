import {connection} from 'next/server';
import {failure,json} from '@/lib/http';
import {searchLibrary} from '@/lib/library-catalog';
import {rateLimit} from '@/lib/security';
export async function GET(request:Request){try{await connection();await rateLimit('public-library',45);const params=new URL(request.url).searchParams,q=(params.get('q')??'').normalize('NFKC').trim();const result=await searchLibrary(q),pages=Math.max(1,Math.ceil(result.books.length/12)),requested=Number(params.get('page')),page=Number.isSafeInteger(requested)?Math.max(1,Math.min(pages,requested)):1;return json({query:q,books:result.books.slice((page-1)*12,page*12),total:result.books.length,page,pages,checkedAt:result.checkedAt,source:'北護圖書館公開館藏目錄',availability:'UNKNOWN',truncated:result.books.length===300});}catch(e){return failure(e);}}
