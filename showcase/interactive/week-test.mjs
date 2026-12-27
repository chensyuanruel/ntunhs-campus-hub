import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
for(const width of [360,1366]){
 const p=await browser.newPage({viewport:{width,height:820},geolocation:{latitude:25.1187862,longitude:121.5192319,accuracy:10},permissions:['geolocation']});
 p.setDefaultTimeout(3000);
 await p.goto(process.argv[2]);
 await p.click('nav [data-view=plan]');
 assert.equal(await p.locator('#grid button').count(),98);
 await p.click('#grid .free');
 console.log(await p.innerText('#when'),await p.innerText('#total'));
 await p.click('#cards [data-act=toggle]');
 await p.click('nav [data-view=plan]');
 await p.click('.full');
 console.log(await p.inputValue('#room'),await p.innerText('#route'));
 await p.fill('#room','F601');
 await p.click('#play');
 await p.waitForSelector('animateMotion',{state:'attached'});
 await p.click('#gps');
 await p.getByText('定位成功').waitFor();
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(width,await p.innerText('#route'));
}
}finally{await browser.close();}
