// Bounded, read-only local verification. Never targets school or production URLs.
import {setTimeout as delay} from 'node:timers/promises';
import {performance} from 'node:perf_hooks';
const origin=process.env.CATALOG_TEST_ORIGIN??'http://127.0.0.1:3101';
if(origin!=='http://127.0.0.1:3101')throw Error('只允許隔離本機測試網址');
const seconds=Number(process.env.CATALOG_TEST_SECONDS??60),concurrency=100;
if(!Number.isInteger(seconds)||seconds<1||seconds>60)throw Error('測試時間限1至60秒');
const start=performance.now(),end=start+seconds*1000,times=[];
const counts={ok:0,throttled:0,serverError:0,networkError:0,retryHeaderMissing:0,cacheHits:0};
await Promise.all(Array.from({length:concurrency},async(_,worker)=>{
 while(performance.now()<end){
  const begin=performance.now();
  try{
   const response=await fetch(`${origin}/api/courses?q=${encodeURIComponent(['進階國文','系統分析設計','R語言'][worker%3])}`,{signal:AbortSignal.timeout(7000)});
   await response.arrayBuffer();
   if(response.ok){counts.ok++;times.push(performance.now()-begin);if(response.headers.get('x-catalog-cache')==='HIT')counts.cacheHits++;await delay(20);}
   else if(response.status===429){counts.throttled++;if(response.headers.get('retry-after')!=='1')counts.retryHeaderMissing++;await delay(1000);}
   else{counts.serverError++;await delay(1000);}
  }catch{counts.networkError++;await delay(1000);}
 }
}));
const recovery=await fetch(origin+'/api/courses?q='+encodeURIComponent('進階國文'));
await recovery.arrayBuffer();times.sort((a,b)=>a-b);
const output={checkedAt:new Date().toISOString(),concurrency,requestedSeconds:seconds,elapsedSeconds:(performance.now()-start)/1000,environment:'local Mac development server; not the specified 2vCPU/4GB production benchmark',...counts,meanMs:times.reduce((a,b)=>a+b,0)/(times.length||1),p95Ms:times[Math.max(0,Math.ceil(times.length*.95)-1)]??null,recoveryStatus:recovery.status,pass:counts.ok>0&&counts.throttled>0&&counts.retryHeaderMissing===0&&counts.serverError===0&&counts.networkError===0&&recovery.status===200};
console.log(JSON.stringify(output,null,2));if(!output.pass)process.exitCode=1;
