// SPDX-License-Identifier: MIT
// Lightweight real-time rendering smoke test, separate from virtual-time race regressions.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const started=Date.now();await page.goto(process.env.GAME_URL||'http://127.0.0.1:8173');
  console.log('Cold browser load:',Date.now()-started,'ms');
  const muted=await page.evaluate(async()=>{const {RaceAudio}=await import('./src/audio.js');const a=new RaceAudio();a.unlock();const gain=a.master?.gain.value;await a.ctx?.close();return gain;});
  assert.equal(muted,0,'audio must actually start muted');
  await page.click('#start');await page.waitForTimeout(3700);await page.keyboard.down('ArrowUp');
  const frame=await page.evaluate(()=>new Promise(resolve=>{
    const deltas=[];let last=performance.now();
    function frame(now){deltas.push(now-last);last=now;if(deltas.length<240)requestAnimationFrame(frame);else{deltas.shift();const sorted=[...deltas].sort((a,b)=>a-b);resolve({frames:deltas.length,meanMs:deltas.reduce((a,b)=>a+b,0)/deltas.length,p95Ms:sorted[Math.floor(sorted.length*.95)],maxMs:Math.max(...deltas)});}}
    requestAnimationFrame(frame);
  }));
  console.log('Real-time 1280x800 frame timing:',JSON.stringify(frame));
  assert(frame.meanMs<50,'interactive rendering should exceed 20 fps in headless Chrome');
  await page.keyboard.press('KeyP');
  assert(await page.locator('#paused').isVisible());
  console.log('PASS performance and actual default-muted audio');
}finally{await browser.close();}
