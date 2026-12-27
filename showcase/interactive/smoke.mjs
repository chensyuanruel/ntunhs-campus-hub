import {chromium,webkit} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import ICAL from 'ical.js';
const url=process.argv[2];
for(const [engine,width] of [[chromium,1366],[chromium,360],[process.env.WEBKIT_BIN?webkit:chromium,375]]){
 const browser=await engine.launch(engine===chromium?{channel:'chrome'}:process.env.WEBKIT_BIN?{executablePath:process.env.WEBKIT_BIN}:{});
 try{
  const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(url.startsWith('http')?url:pathToFileURL(url).href);
  await page.getByText('找到 1,274 門課程',{exact:true}).waitFor();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await fits();
  await page.screenshot({path:'.apcc-state/demo-'+width+'.png'});
  const click=async name=>page.getByRole('button',{name,exact:true}).click();
  await page.locator('#q').fill('R語言');
  await page.getByText('找到 2 門課程',{exact:true}).waitFor();
  await page.locator('#cards article').first().getByText('加入試排').click();
  await page.reload();
  await page.locator('nav [data-view=plan]').click();
  await fits();
  await click('一鍵模擬加選');
  await page.getByText('模擬結果 · 未送交校方').waitFor();
  const download=page.waitForEvent('download');
  await click('匯入 Google 日曆');
  const ics=await readFile(await (await download).path(),'utf8');
  const entries=new ICAL.Component(ICAL.parse(ics)).getAllSubcomponents('vevent');
  assert.equal(entries.length,18);
  await click('找課程');await click('依空堂找課');
  await click('星期二第1節');await click('星期二第2節');await click('套用空堂');
  await page.locator('#cards article').first().waitFor();await fits();
  await click('管理演練');await click('檢查 CSV');await click('確認發布');
  await page.getByText('已發布至本機示範目錄。').waitFor();
  await fits();
  await click('編輯');await page.locator('#csv').fill((await page.locator('#csv').inputValue()).replace('健康資料分析','整合測試'));
  await click('檢查 CSV');await click('確認發布');
  await page.locator('#locals').getByText('整合測試').waitFor();
  page.once('dialog',dialog=>dialog.accept());await click('下架');
  await page.getByText('尚未匯入示範課程。').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),width,entries.length,'events');
 }finally{await browser.close();}
}
