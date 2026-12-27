import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { normalizeSearch, withinOneEdit, courseSearchScore, availabilityMatch, parseFreeSlots } from '../src/lib/course-search';
import { catalog, querySchema, readCatalogVersion } from '../src/lib/catalog';
import { db } from '../src/lib/db';
import { AppError } from '../src/lib/security';
after(()=>db.$disconnect());
const period=(number:number,startMinute:number,endMinute:number)=>({period:number,startMinute,endMinute});
const monday={weekday:1,startMinute:610,endMinute:660,periodsJson:JSON.stringify([period(3,610,660)]),weeksJson:'[1,2,3]'};

test('normalized Chinese names tolerate one omitted or replaced character; identifiers remain exact',()=>{
 const target={name:'系統分析與設計',code:'431112233',sourceTeachers:'測試教師'};
 assert.equal(normalizeSearch(' ＡＢＣ　系統 分析 '),'abc系統分析');
 assert.equal(withinOneEdit('系統分析設計','系統分析與設計'),true);
 assert.equal(withinOneEdit('系統分西與設計','系統分析與設計'),true);
 assert.equal(withinOneEdit('系分設計','系統分析與設計'),false);
 assert.equal(courseSearchScore('系統分析與設計',target),0);
 assert.equal(courseSearchScore('系統分析',target),10);
 assert.equal(courseSearchScore('系統分析設計',target),30);
 assert.equal(courseSearchScore('系統分西與設計',target),30);
 assert.equal(courseSearchScore('431112234',target),null);
});

test('availability uses every meeting and period; unknown times are not admitted',()=>{
 const cells=new Set(['1:3']);
 assert.equal(availabilityMatch({meetings:[monday]},cells).matches,true);
 assert.equal(availabilityMatch({meetings:[monday,{...monday,weekday:3}]},cells).matches,false);
 assert.equal(availabilityMatch({meetings:[{...monday,endMinute:720,periodsJson:JSON.stringify([period(3,610,660),period(4,670,720)])}]},cells).matches,false);
 assert.equal(availabilityMatch({meetings:[]},cells).unknown,true);
 assert.equal(availabilityMatch({meetings:[{...monday,weeksJson:'[]'}]},cells).unknown,true);
 assert.equal(availabilityMatch({meetings:[{...monday,weeksJson:'[19]'}]},cells).unknown,true);
 assert.equal(availabilityMatch({meetings:[monday],scheduleVerified:false},cells).unknown,true);
 assert.equal(availabilityMatch({meetings:[{...monday,periodsJson:'not JSON'}]},cells).unknown,true);
 assert.equal(availabilityMatch({meetings:[monday]},new Set()).matches,false);
});

test('late periods are treated identically, not hidden from server matching',()=>{
 const late={...monday,startMinute:1225,endMinute:1330,periodsJson:JSON.stringify([period(13,1225,1275),period(14,1280,1330)])};
 assert.equal(availabilityMatch({meetings:[late]},new Set(['1:13'])).matches,false);
 assert.equal(availabilityMatch({meetings:[late]},new Set(['1:13','1:14'])).matches,true);
 assert.deepEqual(parseFreeSlots('7:14,1:3,1:3'),['1:3','7:14']);
 for(const bad of ['0:1','1:15','1:1,','2:x'])assert.throws(()=>parseFreeSlots(bad));
 assert.equal(querySchema.safeParse({freeOnly:'1',freeSlots:''}).success,false);
});

const isolated=!!process.env.DATABASE_URL?.includes('p1-test.db');
test('real catalogue ranks the required typo examples in first five and version binds query snapshot',{skip:!isolated},async()=>{
 for(const q of ['系統分析設計','系統分西與設計']){
  const result=await catalog({q});
  assert.ok(result.courses.slice(0,5).some(c=>c.name==='系統分析與設計'),q);
  assert.ok(result.suggestions.some(c=>c.name==='系統分析與設計'));
  assert.equal(result.catalogVersion,await readCatalogVersion());
 }
 await assert.rejects(()=>catalog({catalogVersion:'stale-published-version'}),e=>e instanceof AppError&&e.status===409);
});

test('database availability excludes any second-day meeting and all untimed rows',{skip:!isolated},async()=>{
 const token=randomUUID(),prefix='search-test-'+token;const term=await db.term.findFirstOrThrow({where:{active:true}}),department=await db.department.findFirstOrThrow();
 const create=async(name:string,meetings:typeof monday[])=>db.course.create({data:{id:prefix+name,code:prefix+name,name:'空堂回歸'+token+name,termId:term.id,departmentId:department.id,credits:2,sourceKind:'CUSTOM',scheduleVerified:true,meetings:{create:meetings.map((m,i)=>({id:prefix+name+i,...m,campus:'測試',room:'測試'}))}}});
 try{
  const yes=await create('only',[monday]);await create('both',[monday,{...monday,weekday:3}]);await create('unknown',[]);
  const result=await catalog({q:'空堂回歸'+token,freeOnly:'1',freeSlots:'1:3'});
  assert.deepEqual(result.courses.map(c=>c.id),[yes.id]);
  assert.equal(result.availability.excludedOutside,1);assert.equal(result.availability.excludedUnknown,1);
 }finally{await db.course.deleteMany({where:{id:{startsWith:prefix}}});}
});
