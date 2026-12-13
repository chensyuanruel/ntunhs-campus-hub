import {test,expect,type APIRequestContext} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
let catalogueFixturePrefix='';
test.afterEach(()=>{if(!catalogueFixturePrefix)return;if(!/^E2E-[a-f0-9]{8}$/.test(catalogueFixturePrefix))throw Error('測試前綴無效');const result=spawnSync('python3',['-c',"import sqlite3,sys; c=sqlite3.connect('prisma/p1-test.db'); c.execute('PRAGMA foreign_keys=ON'); c.execute('DELETE FROM Plan WHERE name=? AND userId=?',(sys.argv[1],'student-a')); c.execute('DELETE FROM Course WHERE sourceKind=? AND code LIKE ?',('LOCAL_CATALOG',sys.argv[1]+'%')); c.commit(); c.close()",catalogueFixturePrefix],{encoding:'utf8'});expect(result.status,result.stderr).toBe(0);catalogueFixturePrefix='';});
const headers={Origin:'http://127.0.0.1:3101'};
const login=(request:APIRequestContext,accountId:string)=>request.post('/api/auth/demo',{headers,data:{accountId}});
test('需求驗收：模糊查詢、空堂全時段、鍵盤關閉、過期詳情與延遲回應',async({page})=>{
 await page.goto('/courses');
 for(const q of ['系統分析設計','系統分西與設計']){
  await page.getByLabel('關鍵字',{exact:true}).fill(q);
  await expect(page.getByRole('heading',{name:'系統分析與設計',exact:true}).first()).toBeVisible();
 }
 const trigger=page.getByRole('button',{name:'依空堂找課',exact:true});await trigger.click();
 const dialog=page.getByRole('dialog');await page.getByRole('button',{name:'套用空堂',exact:true}).click();
 await expect(dialog.getByRole('alert')).toContainText('請先勾選');
 await page.getByLabel('星期一第3節',{exact:true}).check();await page.keyboard.press('Escape');
 await expect(dialog).not.toBeVisible();await expect(trigger).toBeFocused();
 await page.goto('/courses/ntunhs-1151-111200002011A0?catalogVersion=obsolete');
 await expect(page.getByRole('heading',{name:'課程目錄已更新',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'加入模擬方案',exact:true})).toHaveCount(0);
 await page.goto('/courses');
 await page.route('**/api/courses?**',async route=>{
  const url=new URL(route.request().url());if(url.searchParams.get('q')==='R語言'){
   const response=await route.fetch();await new Promise(r=>setTimeout(r,800));await route.fulfill({response});
  }else await route.continue();
 });
 await page.getByLabel('關鍵字',{exact:true}).fill('R語言');
 await page.waitForRequest(r=>r.url().includes('/api/courses?')&&new URL(r.url()).searchParams.get('q')==='R語言');
 await page.getByLabel('關鍵字',{exact:true}).fill('進階國文');
 await expect(page.locator('article.catalog-card').first()).toContainText('進階國文');
 await expect(page.getByRole('status')).toContainText('完全匹配優先');
 await page.unrouteAll({behavior:'wait'});
 await expect(page.getByLabel('關鍵字',{exact:true})).toHaveValue('進階國文');
 await expect(page.locator('article.catalog-card').first()).toContainText('進階國文');
});
test('需求驗收：管理員預覽發布、學生替換、失效版本、週次與手機桌面實畫面',async({page})=>{
 test.setTimeout(90000);page.setDefaultTimeout(10000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await login(page.request,'admin');
 const data=await(await page.request.get('/api/catalog-admin')).json();const termId='ntunhs-1151',departmentId=data.departments[0].id;
 const prefix='E2E-'+randomUUID().slice(0,8);catalogueFixturePrefix=prefix;
 const make=(suffix:string,days:number[],weeks=[1,3])=>({operation:'upsert',code:prefix+suffix,name:'驗收課程'+suffix,departmentId,credits:2,grade:1,className:'隔離驗收',meetings:days.map(weekday=>({weekday,periods:[1,3],weeks,campus:'測試',room:'F601'}))});
 const rows=[make('A',[1]),make('B',[3]),make('C',[1,3])];
 await page.goto('/admin/catalog');await page.getByLabel('發布學期',{exact:true}).selectOption(termId);
 await page.getByLabel('課程資料',{exact:true}).fill(JSON.stringify(rows));await page.getByRole('button',{name:'預覽檢查',exact:true}).click();
 await expect(page.getByRole('heading',{name:'待確認',exact:true})).toBeVisible();
 expect((await(await page.request.get('/api/courses?q='+prefix)).json()).total).toBe(0);
 await page.getByRole('button',{name:'確認發布整批變更',exact:true}).click();await expect(page.getByRole('heading',{name:'已發布',exact:true})).toBeVisible();
 const result=await(await page.request.get('/api/courses?q='+prefix)).json();expect(result.total).toBe(3);
 const courses=Object.fromEntries(result.courses.map((c:{code:string;id:string})=>[c.code.slice(-1),c.id]));
 const catalogVersion=result.catalogVersion;
 await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'test-results/requirements-admin-desktop.png',fullPage:true});
 await login(page.request,'student-a');
 expect((await page.request.get('/api/catalog-admin')).status()).toBe(403);
 const plan=(await(await page.request.post('/api/plans',{headers,data:{termId,name:prefix,requestKey:randomUUID()}})).json()).plan;
 try{
  for(const [index,key] of ['A','B'].entries()){const response=await page.request.patch('/api/plans/'+plan.id,{headers,data:{operation:'add',courseId:courses[key],version:index+1}});expect(response.status(),await response.text()).toBe(200);}
  await page.goto('/courses/'+courses.C+'?catalogVersion='+encodeURIComponent(catalogVersion));
  await page.getByRole('button',{name:'F601・查看位置',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('不可用於導航');await page.keyboard.press('Escape');
  await expect(page.getByRole('button',{name:'F601・查看位置',exact:true})).toBeFocused();
  await page.getByLabel('加入哪個方案？',{exact:true}).selectOption(plan.id);await page.getByRole('button',{name:'查看衝堂並替換',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('移除上述 2 門衝突課程');
  await page.screenshot({path:'test-results/requirements-replacement-before.png',fullPage:true});
  await page.getByRole('button',{name:'取消，保留原課表',exact:true}).click();expect((await(await page.request.get('/api/plans/'+plan.id)).json()).plan.items).toHaveLength(2);
  await page.getByRole('button',{name:'查看衝堂並替換',exact:true}).click();await page.getByRole('button',{name:'確認替換本站試排',exact:true}).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();expect((await(await page.request.get('/api/plans/'+plan.id)).json()).plan.items.map((i:{courseId:string})=>i.courseId)).toEqual([courses.C]);
  await page.goto('/timetable?plan='+plan.id);await page.getByLabel('檢視週次',{exact:true}).selectOption('2');
  await expect(page.locator('table').getByRole('link',{name:'驗收課程C',exact:true})).toHaveCount(0);await page.getByLabel('檢視週次',{exact:true}).selectOption('3');
  await expect(page.locator('table').getByRole('link',{name:'驗收課程C',exact:true}).first()).toBeVisible();
  await page.screenshot({path:'test-results/requirements-timetable-after.png',fullPage:true});
  for(const width of [360,768,1280]){
   await page.setViewportSize({width,height:900});await page.goto('/courses?q='+prefix);await expect(page.getByRole('heading',{name:'找到 3 門課程',exact:true})).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:`test-results/requirements-catalog-${width}.png`,fullPage:true});
  }
  expect(errors).toEqual([]);
 }finally{
  const current=(await(await page.request.get('/api/plans/'+plan.id)).json()).plan;if(current)await page.request.patch('/api/plans/'+plan.id,{headers,data:{operation:'delete',version:current.version}});
 }
});
