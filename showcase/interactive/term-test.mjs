import {chromium,webkit} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
for(const [engine,width] of [[chromium,1366],[chromium,360],[webkit,390]]){
 const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
 try {
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500,isMobile:width<500});
  p.setDefaultTimeout(7000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const check=async(term,count)=>{
   await p.waitForSelector('#term'+term+'[aria-current]');
   assert.equal(await p.innerText('#total'),'找到 '+count+' 門課程');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await p.goto(process.argv[2]);
  await check('1151','1,274');
  await p.click('#cards [data-act=toggle]');
  await p.click('#cards [data-act=star]');
  await p.click('#term1152');
  await check('1152','852');
  assert.equal(await p.innerText('#count'),'0');
  await p.click('#saved');
  assert.equal(await p.innerText('#total'),'找到 0 門課程');
  await p.click('#reset');
  await p.fill('#q','43160187201110');
  await p.selectOption('#weekday','2');
  assert.match(await p.innerText('#cards'),/人工智慧專題討論/);
  await p.click('#cards [data-act=toggle]');
  await p.click('nav [data-view=plan]');
  assert.match(await p.innerText('#planTerm'),/下學期/);
  const download=p.waitForEvent('download');
  await p.click('#ics');
  const file=await download;
  assert.match(file.suggestedFilename(),/115-2/);
  const ics=await readFile(await file.path(),'utf8');
  const dates=[...ics.matchAll(/DTSTART;TZID=Asia\/Taipei:(\d{8})T101000/g)].map(m=>m[1]);
  assert.equal(dates.length,17);
  assert.equal(dates[0],'20270216');
  assert.equal(dates.at(-1),'20270615');
  assert(!dates.includes('20270406'));
  for(const [term,title] of [['1151','R語言'],['1152','人工智慧專題討論']]){
   await p.click('#plan'+term);
   await p.waitForSelector('#plan'+term+'[aria-current=page]:visible');
   assert((await p.innerText('#planList')).includes(title));
   assert.equal(await p.innerText('#count'),'1');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.reload();
  await p.waitForSelector('#plan1152[aria-current=page]:visible');
  await p.click('nav [data-view=browse]');
  await p.click('#term1151');
  await check('1151','1,274');
  assert.equal(await p.innerText('#count'),'1');
  await p.click('#saved');
  assert.match(await p.innerText('#cards'),/R語言/);
  await p.click('#term1152');
  await check('1152','852');
  assert.equal(await p.innerText('#count'),'1');
  await p.click('#auto');
  await p.waitForSelector('#planTerm:visible');
  assert(Number(await p.innerText('#count'))>1);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),width,'1151/1152, filters, favorites, timetable, calendar, scheduling');
 } finally {await browser.close();}
}
