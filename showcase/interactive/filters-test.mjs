import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try {
 for(const width of [360,1366]){
  const p=await browser.newPage({viewport:{width,height:844}});
  p.setDefaultTimeout(4000);
  await p.goto(process.argv[2]);
  await p.waitForSelector('#cards article');
  const total=()=>p.innerText('#total');
  const initial=await total();
  const hasR=async expected=>assert.equal(await p.locator('#cards [data-id="43160185501110"]').count(),expected);
  await p.fill('#q','R語言');
  for(const [key,value] of Object.entries({dept:'人工智慧與健康大數據研究所日間部碩士班',grade:'1',weekday:'2',kind:'選修',filterCredits:'2',seats:'unknown'}))await p.selectOption('#'+key,value);
  await p.fill('#fromTime','08:10');
  await p.fill('#toTime','10:00');
  await hasR(1);
  assert.match(await p.innerText('#advancedCount'),/8/);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const [key,value] of Object.entries({dept:2,grade:'2',weekday:'3',kind:'必修',filterCredits:'3',seats:'open'})){
   const el=p.locator('#'+key),old=await el.inputValue();
   await el.selectOption(key==='dept'?{index:value}:value);
   await hasR(0);
   await el.selectOption(old);
   await hasR(1);
  }
  await p.fill('#toTime','08:10');
  assert.match(await p.innerText('#filterHint'),/晚於/);
  await p.fill('#fromTime','07:00');
  await hasR(0);
  await p.fill('#toTime','08:11');
  await hasR(1);
  await p.click('#advanced summary');
  await p.click('#reset');
  assert.equal(await total(),initial);
  console.log(width,initial,'PASS');
  await p.close();
 }
} finally {await browser.close();}
