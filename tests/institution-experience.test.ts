import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {db} from '../src/lib/db';
import {demoLogin} from '../src/lib/security';
import {createPlan} from '../src/lib/plans';
import {addToCurrentPlan} from '../src/lib/current-plan';
import {campus,campusRoute,roomBuilding,positionStart,metres} from '../src/lib/campus-routing';
import {parseLibraryFeed} from '../src/lib/library-catalog';
after(()=>db.$disconnect());
test('館藏解析使用真實介面格式；來源腳本不執行，非法XML及非館藏ID拒絕',()=>{
 const xml='<?xml version="1.0"?><feed><entry><title type="html">題名 書目測試 &amp; 資料</title><id>ent://SD_ILS/0/SD_ILS:123</id><content type="html">作者：測試作者&lt;br/&gt;出版年 2024</content></entry></feed><script>neverRun()</script>';
 const books=parseLibraryFeed(xml);assert.equal(books.length,1);assert.equal(books[0].title,'書目測試 & 資料');assert.equal(books[0].description.includes('<br'),false);assert.equal(books[0].availability,'UNKNOWN');assert.ok(books[0].sourceUrl.startsWith('https://ntunhs.ent.sirsi.net/'));assert.throws(()=>parseLibraryFeed('<!DOCTYPE x>'+xml));assert.throws(()=>parseLibraryFeed('<html>upstream unavailable</html>'));assert.deepEqual(parseLibraryFeed(xml.replace('ent://SD_ILS/0/SD_ILS:123','https://evil.test')),[]);
});
test('校園教室、路網與定位：不猜測未知教室，不接受遠方或低精度GPS，路線全部沿收錄路段',()=>{
 assert.equal(roomBuilding('F601')?.name,'學思樓');assert.equal(roomBuilding('G109')?.name,'教學大樓');assert.equal(roomBuilding('X999'),null);assert.equal(roomBuilding('F9999'),null);assert.equal(roomBuilding('F906')?.name,'學思樓');
 const start=campus.starts[0].id,point=(campus.nodes as Record<string,{lat:number;lon:number}>)[start];assert.equal(positionStart({...point,accuracy:5}).id,start);assert.throws(()=>positionStart({...point,accuracy:100}));assert.throws(()=>positionStart({lat:0,lon:0,accuracy:5}));
 const edges=new Set(campus.roads.flatMap(r=>r.segments.flatMap(([a,b])=>[a+':'+b,b+':'+a]))),entries=Object.entries(campus.nodes);
 for(const building of campus.buildings){const route=campusRoute(start,building.id);assert.ok(route.distance>=0);assert.ok(route.endOffset<=120);for(let i=1;i<route.points.length;i++){const a=entries.find(([,p])=>metres(p,route.points[i-1])<.01)![0],b=entries.find(([,p])=>metres(p,route.points[i])<.01)![0];assert.ok(edges.has(a+':'+b));}}
});
test('目前試排自動建立、重送不重複、每學期唯一，歷史方案仍保留',async()=>{
 assert.ok(process.env.DATABASE_URL?.includes('p1-test.db'));const username='current-'+randomUUID();const user=await db.user.create({data:{id:randomUUID(),username,displayName:'目前試排測試',role:'STUDENT',isDemo:true}});
 try{const course=await db.course.findFirstOrThrow({where:{active:true,scheduleVerified:true,meetings:{some:{}}}});const one=await addToCurrentPlan(user,course.id),two=await addToCurrentPlan(user,course.id);assert.equal(one.id,two.id);assert.equal(two.items.length,1);assert.equal(one.version,two.version);assert.equal(await db.plan.count({where:{userId:user.id,current:true}}),1);
 const history=await createPlan(user,{name:'保留的替代方案',termId:course.termId,requestKey:randomUUID()});assert.equal(history.current,false);assert.equal(await db.plan.count({where:{userId:user.id}}),2);await assert.rejects(()=>db.plan.create({data:{userId:user.id,termId:course.termId,name:'不可重複目前',current:true}}));const teacher=await demoLogin('teacher-a');await assert.rejects(()=>addToCurrentPlan(teacher,course.id));
 }finally{await db.plan.deleteMany({where:{userId:user.id}});await db.user.delete({where:{id:user.id}});}
});
