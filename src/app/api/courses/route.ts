import { connection } from 'next/server';
import { querySchema } from '@/lib/catalog';
import {serveCatalog} from '@/lib/catalog-serving';
import { json, failure } from '@/lib/http';
import { AppError } from '@/lib/security';
export async function GET(request:Request){
 try{
  await connection();
  const parsed=querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if(!parsed.success)throw new AppError(422,'INVALID_COURSE_QUERY',parsed.error.issues[0]?.message??'查詢條件不正確。');
  const result=await serveCatalog(parsed.data);const response=json(result.value);response.headers.set('X-Catalog-Version',result.value.catalogVersion);response.headers.set('X-Catalog-Cache',result.cache);return response;
 }catch(error){const response=failure(error);if(error instanceof AppError&&[429,503].includes(error.status))response.headers.set('Retry-After','1');return response;}
}
