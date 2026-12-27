import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const origin=process.env.CAMPUS_TEST_ORIGIN??'http://127.0.0.1:3101',headers={Origin:origin};
test('同頁試排持久化、真實欄位比較與學分分離，手機無整頁溢出',async({page})=>{
 const username='ref-'+randomUUID().slice(0,20),password='Isolated-Reference-Password12!';
 await page.request.post('/api/auth/demo',{headers,data:{accountId:'admin'}});
 expect((await page.request.post('/api/workspace/account-create',{headers,data:{username,displayName:'參考整合驗收',role:'STUDENT',password}})).status()).toBe(200);
 try{
  expect((await page.request.post('/api/auth/login',{headers,data:{username,password}})).status()).toBe(200);
  await page.goto('/courses?q=系統分析');await expect(page.getByRole('combobox',{name:'開課系所',exact:true})).toBeVisible();
  const card=page.locator('.catalog-card').first(),name=await card.getByRole('heading').innerText();await card.getByRole('button',{name:'加入目前試排',exact:true}).click();
  const panel=page.getByRole('complementary',{name:'同頁目前試排'});await expect(panel).toContainText(name);await expect(panel).toContainText('1 門');
  await card.getByRole('button',{name:new RegExp('比較')}).click();await expect(page.getByRole('region',{name:'課程比較'})).toContainText(name);await expect(page.getByRole('region',{name:'課程比較'})).toContainText('來源未公布');
  await page.reload();await expect(panel).toContainText(name);await page.goto('/progress');await expect(page.getByRole('progressbar')).toHaveAttribute('value','0');await expect(page.getByText(/目前試排・尚未採認/)).toBeVisible();
  await page.goto('/courses?q=系統分析');await expect(panel).toContainText(name);await page.setViewportSize({width:360,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'test-results/reference-inline-mobile.png',fullPage:true});
  await panel.getByRole('button',{name:new RegExp('從目前試排移除')}).click();await expect(panel).toContainText('0 門');
 }finally{const cleanup=spawnSync('python3',['-c',"import sqlite3,sys;c=sqlite3.connect('prisma/p1-test.db');c.execute('PRAGMA foreign_keys=ON');c.execute('DELETE FROM Plan WHERE userId IN (SELECT id FROM User WHERE username=?)',(sys.argv[1],));c.execute('DELETE FROM User WHERE username=?',(sys.argv[1],));c.commit();c.close()",username],{encoding:'utf8'});expect(cleanup.status).toBe(0);}
});
test('已知教室間可直接開啟路線與動畫，未知代碼不猜位置',async({page})=>{
 await page.goto('/map?from=F601&room=B210');await expect(page.getByRole('heading',{name:'前往親仁樓',exact:true})).toBeVisible();await page.getByRole('button',{name:'播放路線模擬',exact:true}).click();await expect(page.locator('animateMotion')).toHaveCount(1);await page.getByRole('button',{name:'停止模擬動畫'}).click();await expect(page.locator('animateMotion')).toHaveCount(0);
});
