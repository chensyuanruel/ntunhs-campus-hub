import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ReadAdmission,VersionedReadCache,CatalogOverloaded} from '../src/lib/catalog-serving';
test('60秒快取、目錄版本隔離、LRU容量與失敗不快取',async()=>{
 let now=0,calls=0;const cache=new VersionedReadCache<number>(60000,2,()=>now),load=async()=>++calls;
 assert.equal((await cache.get('v1:fall:q1',load)).cache,'MISS');
 assert.equal((await cache.get('v1:fall:q1',load)).value,1);assert.equal(calls,1);
 assert.equal((await cache.get('v2:fall:q1',load)).value,2);
 assert.equal((await cache.get('v2:spring:q1',load)).value,3);
 assert.equal((await cache.get('v1:fall:q1',load)).cache,'MISS');
 now=60000;assert.equal((await cache.get('v1:fall:q1',load)).cache,'MISS');
 await assert.rejects(()=>cache.get('error',async()=>{throw Error('database failure');}));
 assert.equal((await cache.get('error',load)).cache,'MISS');
});
test('相同查詢合併執行；併發超量拒絕，失敗後釋放容量',async()=>{
 const cache=new VersionedReadCache<number>();let resolve!:(n:number)=>void,calls=0;
 const load=()=>{calls++;return new Promise<number>(r=>{resolve=r;});};
 const one=cache.get('v1',load),two=cache.get('v1',load);resolve(7);
 assert.deepEqual([await one,await two],[{value:7,cache:'MISS'},{value:7,cache:'COALESCED'}]);assert.equal(calls,1);
 const admission=new ReadAdmission(1);let release!:()=>void;const pending=admission.run(()=>new Promise<void>(r=>{release=r;}));
 await assert.rejects(()=>admission.run(async()=>1),e=>e instanceof CatalogOverloaded&&e.status===429);
 release();await pending;await assert.rejects(()=>admission.run(async()=>{throw Error('failed');}));
 assert.equal(await admission.run(async()=>42),42);
});
test('即使快取很快仍以每秒預算保護，下一秒恢復',async()=>{
 let now=0;const admission=new ReadAdmission(8,2,()=>now);
 assert.equal(await admission.run(async()=>1),1);assert.equal(await admission.run(async()=>2),2);
 await assert.rejects(()=>admission.run(async()=>3),e=>e instanceof CatalogOverloaded);
 now=1000;assert.equal(await admission.run(async()=>4),4);
});
