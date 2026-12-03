// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {createTrack,atDistance,nearest,angleDiff} from '../game/src/track.js';
import {makeRace,stepRace,rivalInput,resetCar,standings} from '../game/src/physics.js';
const neutral={gas:false,brake:false,steer:0,slide:false,boost:false};
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS',name);}
for(let index=0;index<2;index++){
  const track=createTrack(index);
  test(`track ${index}: closed, bounded, accurate arc-length projection`,()=>{
    assert(track.length>2200&&track.length<3400);
    for(let s=0;s<track.length;s+=13){const p=atDistance(track,s),n=nearest(track,p.x,p.y);assert(n.distance<.01);assert(Math.abs(n.s-s)<.05);assert(p.x>60&&p.x<1200&&p.y>100&&p.y<730);}
    const a=atDistance(track,0),b=atDistance(track,track.length);assert.equal(a.x,b.x);assert.equal(a.y,b.y);
  });
  test(`track ${index}: checkpoint integrity prevents finish-line farming`,()=>{
    const r=makeRace(track);r.state='racing';r.cars=r.cars.slice(0,1);
    for(let i=0;i<40;i++){const p=atDistance(track,i%2?20:-20);Object.assign(r.player,{x:p.x,y:p.y,vx:0,vy:0});stepRace(r,neutral,1/120);}
    assert.equal(r.player.lap,0);assert.equal(r.player.finished,false);
  });
  for(let car=0;car<3;car++)test(`track ${index}, car ${car}: full three-lap race`,()=>{
    const r=makeRace(track,car);let steps=0,maxOff=0,off=0;
    while(r.state!=='finished'&&steps<120*160){const c=r.player;stepRace(r,rivalInput(r,c,1/120),1/120);off=c.offroad?off+1:0;maxOff=Math.max(maxOff,off);assert(Number.isFinite(c.x)&&Number.isFinite(c.vx));steps++;}
    assert.equal(r.state,'finished',`stuck at ${r.player.progress.toFixed(1)} / ${track.length*3}, max offroad ${(maxOff/120).toFixed(2)}s`);
    assert.equal(r.player.lap,3);assert.equal(r.player.lapTimes.length,3);assert(r.elapsed>30);assert(r.elapsed<150);
    assert.equal(standings(r).length,6);console.log('  race',r.elapsed.toFixed(2),'seconds; place',standings(r).indexOf(r.player)+1,'offroad streak',maxOff/120);
  });
}
test('pause, reverse, brake, reset and boost',()=>{
  const r=makeRace(createTrack());r.state='paused';stepRace(r,{...neutral,gas:true},1);assert.equal(r.elapsed,0);
  r.state='racing';r.cars=r.cars.slice(0,1);
  for(let i=0;i<50;i++)stepRace(r,{...neutral,gas:true},1/120);
  const speed=Math.hypot(r.player.vx,r.player.vy);assert(speed>30);
  const boost=r.player.boost;stepRace(r,{...neutral,gas:true,boost:true},1/120);assert(r.player.boost<boost);
  for(let i=0;i<8;i++)stepRace(r,{...neutral,brake:true},1/120);assert(Math.hypot(r.player.vx,r.player.vy)<speed);
  resetCar(r);assert.equal(r.player.vx,0);assert.equal(r.player.vy,0);assert(nearest(r.track,r.player.x,r.player.y).distance<.01);
});
console.log(`${passed} regression tests passed`);
