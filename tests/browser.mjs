// SPDX-License-Identifier: MIT
// Optional development test dependency: npm install --no-save playwright.
// Drives actual keyboard events, never assigns player position or race state.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
const gameURL=process.env.GAME_URL||'http://127.0.0.1:8173';
await page.clock.install();await page.goto(gameURL);await page.clock.runFor(300);
mkdirSync('screenshots',{recursive:true});
await page.screenshot({path:'screenshots/03-garage.jpg',type:'jpeg',quality:84});
assert.equal(await page.title(),'SALTSHIFT — Coastal racing club');
await page.click('#sound');assert.equal(await page.locator('#sound').innerText(),'SOUND ON');
await page.click('#start');await page.clock.runFor(3800);
assert.equal(await page.evaluate(()=>saltshift.race.state),'racing');
await page.keyboard.press('KeyP');const before=await page.evaluate(()=>saltshift.race.elapsed);
await page.clock.runFor(900);assert.equal(await page.evaluate(()=>saltshift.race.elapsed),before);
await page.click('#resume');
let held=new Set();
async function driveStep(ms=90){
  const ctrl=await page.evaluate(async()=>{
    const {atDistance,angleDiff,clamp}=await import('./src/track.js');
    const r=saltshift.race,c=r.player,t=r.track,speed=Math.hypot(c.vx,c.vy);
    const q=atDistance(t,c.s+48+speed*.30),near=atDistance(t,c.s+30),far=atDistance(t,c.s+140);
    const error=angleDiff(Math.atan2(q.y-c.y,q.x-c.x),c.angle),bend=Math.abs(angleDiff(far.angle,near.angle));
    const desired=clamp((c.spec.max-13)*(1-bend*.48),98,c.spec.max);
    return {left:error<-.09,right:error>.09,gas:speed<desired+3,brake:speed>desired+17,state:r.state,elapsed:r.elapsed,progress:c.progress,lap:c.lap,drift:c.drift,boost:c.boost};
  });
  const wanted=new Set();if(ctrl.left)wanted.add('ArrowLeft');if(ctrl.right)wanted.add('ArrowRight');if(ctrl.gas)wanted.add('ArrowUp');if(ctrl.brake)wanted.add('ArrowDown');
  for(const key of held)if(!wanted.has(key))await page.keyboard.up(key);
  for(const key of wanted)if(!held.has(key))await page.keyboard.down(key);
  held=wanted;await page.clock.runFor(ms);return ctrl;
}
let cover=false,finished=false,maxDrift=0;
for(let i=0;i<1500;i++){
  const c=await driveStep();maxDrift=Math.max(maxDrift,c.drift);
  if(!cover&&c.elapsed>18){await page.screenshot({path:'screenshots/01-saltworks-race.jpg',type:'jpeg',quality:84});cover=true;}
  if(c.state==='finished'){finished=true;break;}
}
for(const key of held)await page.keyboard.up(key);held.clear();
assert(finished,'keyboard-driven daylight race must finish');assert(await page.locator('#results').isVisible());
await page.screenshot({path:'screenshots/04-checkered-flag.jpg',type:'jpeg',quality:84});
console.log('DAYLIGHT',await page.evaluate(()=>({time:saltshift.race.elapsed,laps:saltshift.race.player.lap,drift:saltshift.race.player.driftTotal,collisions:saltshift.race.player.collisions,place:document.querySelector('#position').textContent})), 'max consecutive drift',maxDrift);
await page.click('#garage');await page.click('[data-track="1"]');await page.click('[data-car="1"]');await page.click('#start');await page.clock.runFor(3800);
for(let i=0;i<220;i++)await driveStep();
await page.screenshot({path:'screenshots/02-low-tide-race.jpg',type:'jpeg',quality:84});
await page.keyboard.press('KeyR');await page.clock.runFor(20);
assert.equal(await page.evaluate(()=>saltshift.trackIndex),1);assert.equal(await page.evaluate(()=>saltshift.carIndex),1);
console.log('BLUE HOUR',await page.evaluate(()=>({time:saltshift.race.elapsed,lap:saltshift.race.player.lap,progress:saltshift.race.player.progress})));
assert.deepEqual(errors,[]);assert(requests.every(url=>url.startsWith(gameURL+'/')||url.startsWith('data:')));
console.log('PASS browser: menus, sound, countdown, pause, keyboard driving, three laps, results, track/car switching, reset, no errors, no external requests.');
await browser.close();
