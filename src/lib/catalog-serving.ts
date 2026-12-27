import {catalog,querySchema,readCatalogVersion,type CourseQuery} from './catalog';
import {AppError} from './security';

export class CatalogOverloaded extends AppError {
  constructor(){super(429,'CATALOG_BUSY','課程查詢忙碌中，請1秒後重試；已儲存的試排不受影響。');}
}
export class ReadAdmission {
  private active=0;
  private windowStart=0;
  private received=0;
  constructor(private readonly limit:number,private readonly budget=160,private readonly now=Date.now){}
  async run<T>(work:()=>Promise<T>):Promise<T>{
    const now=this.now();
    if(now-this.windowStart>=1000){this.windowStart=now;this.received=0;}
    if(this.active>=this.limit||this.received>=this.budget)throw new CatalogOverloaded();
    this.received++;
    this.active++;
    try{return await work();}finally{this.active--;}
  }
}
/** Server-only public catalogue cache. No sessions or private planner data enter it. */
export class VersionedReadCache<T> {
  private values=new Map<string,{value:T;expires:number}>();
  private pending=new Map<string,Promise<T>>();
  constructor(private readonly ttl=60000,private readonly capacity=100,private readonly now=Date.now){}
  async get(key:string,load:()=>Promise<T>){
    const saved=this.values.get(key);
    if(saved&&saved.expires>this.now()){
      this.values.delete(key);this.values.set(key,saved);return {value:saved.value,cache:'HIT' as const};
    }
    this.values.delete(key);
    const running=this.pending.get(key);if(running)return {value:await running,cache:'COALESCED' as const};
    const promise=load();this.pending.set(key,promise);
    try{
      const value=await promise;
      this.values.set(key,{value,expires:this.now()+this.ttl});
      while(this.values.size>this.capacity)this.values.delete(this.values.keys().next().value!);
      return {value,cache:'MISS' as const};
    }finally{this.pending.delete(key);}
  }
}

const reads=new ReadAdmission(8);
const cache=new VersionedReadCache<Awaited<ReturnType<typeof catalog>>>();
const keyFor=(query:CourseQuery,version:string)=>JSON.stringify({...query,catalogVersion:version});
export async function serveCatalog(input:unknown){
  const query=querySchema.parse(input);
  return reads.run(async()=>{
    // A version lookup is deliberately never served from the cache.
    const version=await readCatalogVersion();
    if(query.catalogVersion&&query.catalogVersion!==version)throw new AppError(409,'CATALOG_STALE','課程目錄已更新，請重新查詢。');
    const start=Date.now();
    const result=await cache.get(keyFor(query,version),()=>catalog({...query,catalogVersion:version}));
    // Never label a late database result as an on-time successful query.
    if(Date.now()-start>5000)throw new AppError(503,'CATALOG_TIMEOUT','查詢超過5秒，請稍後重試；原試排已保留。');
    return {...result,version};
  });
}
