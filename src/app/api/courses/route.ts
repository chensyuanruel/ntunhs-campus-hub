import { connection } from 'next/server';
import { catalog, querySchema } from '@/lib/catalog';
import { json, failure } from '@/lib/http';
import { AppError } from '@/lib/security';
export async function GET(request:Request){
 try{
  await connection();
  const parsed=querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if(!parsed.success)throw new AppError(422,'INVALID_COURSE_QUERY',parsed.error.issues[0]?.message??'查詢條件不正確。');
  const result=await catalog(parsed.data);const response=json(result);response.headers.set('X-Catalog-Version',result.catalogVersion);return response;
 }catch(error){return failure(error);}
}
