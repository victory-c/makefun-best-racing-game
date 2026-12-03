// SPDX-License-Identifier: MIT
// Lifecycle and fixed 120Hz simulation, with keyboard-only driving and mouse-operated menus.
import {createTrack,atDistance} from './track.js';
import {makeRace,stepRace,resetCar} from './physics.js';
import {Renderer} from './render.js';
import {RaceAudio} from './audio.js';
import {$,show,updateHUD,showResults} from './ui.js';
let trackIndex=0,carIndex=0,track=createTrack(0),race=makeRace(track,0),mode='menu',beforePause='racing';
const renderer=new Renderer($('race'),track),audio=new RaceAudio(),keys=new Set();
let last=performance.now(),accumulator=0,hudCounter=0,previewTime=0,resultShown=false;
function eventLabels(){
  $('event').innerHTML=`0${trackIndex+1} / ${track.name} <small>3 LAPS · 6 DRIVERS · ${track.night?'BLUE HOUR':'DRY ASPHALT'}</small>`;
  $('course-label').innerHTML=`${track.name} <i>●</i> ${track.subtitle}`;
}
function refresh(){track=createTrack(trackIndex);race=makeRace(track,carIndex);renderer.setTrack(track);eventLabels();}
function start(){
  audio.unlock();keys.clear();race=makeRace(track,carIndex);mode='race';resultShown=false;accumulator=0;audio.lastCount=-1;
  for(const id of ['menu','results','paused'])show(id,false);
  for(const id of ['telemetry','speedbox','raceboard'])show(id,true);
  updateHUD(race);$('start').blur();
}
function garage(){
  mode='menu';keys.clear();refresh();
  for(const id of ['results','paused','telemetry','speedbox','raceboard'])show(id,false);
  show('menu',true);$('announcement').textContent='';$('drift').textContent='';
}
function pause(){
  if(mode!=='race'||race.state==='finished')return;
  if(race.state==='paused'){race.state=beforePause;show('paused',false);}
  else{beforePause=race.state;race.state='paused';show('paused',true);}
  keys.clear();accumulator=0;
}
$('start').onclick=start;$('pause').onclick=pause;$('resume').onclick=pause;$('quit').onclick=garage;
$('sound').onclick=()=>{$('sound').textContent=audio.toggle()?'SOUND ON':'SOUND OFF';};
for(const button of document.querySelectorAll('[data-track]'))button.onclick=()=>{
  trackIndex=Number(button.dataset.track);document.querySelectorAll('[data-track]').forEach(b=>b.classList.toggle('selected',b===button));refresh();
};
for(const button of document.querySelectorAll('[data-car]'))button.onclick=()=>{
  carIndex=Number(button.dataset.car);document.querySelectorAll('[data-car]').forEach(b=>b.classList.toggle('selected',b===button));refresh();
};
const controls=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyW','KeyA','KeyS','KeyD'];
window.addEventListener('keydown',e=>{
  if(controls.includes(e.code))e.preventDefault();
  if(!e.repeat){if(e.code==='KeyP'||e.code==='Escape')pause();if(e.code==='KeyR'&&mode==='race'&&race.state==='racing')resetCar(race);if(e.code==='Enter'&&mode==='menu')start();}
  keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();if(mode==='race'&&race.state!=='paused'&&race.state!=='finished')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race'&&race.state!=='paused'&&race.state!=='finished')pause();});
function input(){return {gas:keys.has('ArrowUp')||keys.has('KeyW'),brake:keys.has('ArrowDown')||keys.has('KeyS'),steer:Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),slide:keys.has('Space'),boost:keys.has('ShiftLeft')||keys.has('ShiftRight')};}
function frame(now){
  const dt=Math.min((now-last)/1000,.05);last=now;previewTime+=dt;
  if(mode==='race'){
    accumulator+=dt;while(accumulator>=1/120){stepRace(race,input(),1/120);accumulator-=1/120;}
    if(++hudCounter%4===0)updateHUD(race);
    if(race.state==='finished'&&!resultShown){resultShown=true;keys.clear();$('announcement').textContent='';showResults(race,start,garage);audio.tone(660,.5);}
  }else{
    for(const car of race.cars){const p=atDistance(track,previewTime*(130+car.id*3)-car.id*85);Object.assign(car,{x:p.x,y:p.y,angle:p.angle});}
  }
  audio.update(race,mode==='race'&&race.state!=='paused'&&race.state!=='finished');
  renderer.draw(race,previewTime,mode==='menu');requestAnimationFrame(frame);
}
eventLabels();requestAnimationFrame(frame);
// Read-only diagnostics used by regression tests, useful to players reporting handling issues.
Object.defineProperty(window,'saltshift',{get:()=>({mode,trackIndex,carIndex,race})});
