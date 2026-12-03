// SPDX-License-Identifier: MIT
// Fixed-step arcade vehicle dynamics. No position snapping or automatic player steering.
import {atDistance, nearest, clamp, mod, angleDiff} from './track.js';
export const VEHICLES=[
  {name:'KESTREL',max:235,accel:108,turn:2.35,grip:8.5,length:29,width:15},
  {name:'NEEDLE',max:222,accel:119,turn:2.65,grip:11.2,length:28,width:13},
  {name:'BARGE',max:250,accel:98,turn:2.05,grip:6.9,length:32,width:17},
];
const NAMES=['YOU','BRINE','MICA','SABLE','REEF','FLINT'];
export const COLORS=['#ffc773','#e48b8b','#9cd7da','#d6cfb1','#8fa9ee','#a9c98a'];
export function makeRace(track,vehicle=0) {
  const cars=Array.from({length:6},(_,i)=>{
    const s=-20-Math.floor((5-i)/2)*37, lane=((5-i)%2===0?-13:13), p=atDistance(track,s,lane);
    return {id:i,name:NAMES[i],color:COLORS[i],spec:VEHICLES[i===0?vehicle:(i%3)],x:p.x,y:p.y,angle:p.angle,vx:0,vy:0,
      s:p.s,unwrapped:s,progress:s,lap:0,nextCheckpoint:0,lastLapTime:0,lapTimes:[],finished:false,finishTime:0,
      boost:i===0?.35:0,drift:0,driftTotal:0,driftBank:0,slip:0,offroad:false,boosting:false,steer:0,collisions:0};
  });
  return {track,cars,player:cars[0],elapsed:0,countdown:3.5,state:'countdown',particles:[],skids:[],flash:0,shake:0,finishOrder:[],bestLap:Infinity,message:'',messageTime:0};
}
export function rivalInput(race,c,dt) {
  const speed=Math.hypot(c.vx,c.vy),look=48+speed*.30;
  const lane=Math.sin(c.id*4.4+race.elapsed*.25)*11;
  const target=atDistance(race.track,c.s+look,lane);
  const error=angleDiff(Math.atan2(target.y-c.y,target.x-c.x),c.angle);
  const near=atDistance(race.track,c.s+30),far=atDistance(race.track,c.s+140);
  const bend=Math.abs(angleDiff(far.angle,near.angle));
  const behind=(race.player.progress-c.progress)/race.track.length;
  const desired=clamp((c.spec.max-12-c.id*1.5)*(1-bend*.48)+clamp(behind,-.5,.5)*24,98,c.spec.max);
  return {gas:speed<desired,brake:speed>desired+12,steer:clamp(error*2.6,-1,1),slide:false,boost:false};
}
function vehicleStep(race,c,input,dt) {
  const track=race.track, road=nearest(track,c.x,c.y), spec=c.spec;
  let forward=c.vx*Math.cos(c.angle)+c.vy*Math.sin(c.angle);
  let lateral=-c.vx*Math.sin(c.angle)+c.vy*Math.cos(c.angle);
  c.offroad=road.distance>track.width+3;
  const turn=clamp(input.steer,-1,1), slipMode=input.slide&&Math.abs(forward)>55;
  c.steer+= (turn-c.steer)*Math.min(1,dt*13);
  const steering=c.steer*spec.turn*clamp(Math.abs(forward)/80,0,1)/(1+Math.abs(forward)/240);
  c.angle+=steering*dt*(forward<0?-1:1)*(slipMode?1.28:1);
  c.boosting=!!(input.boost&&c.boost>.01&&input.gas&&!c.offroad&&forward>30);
  c.drafting=false;
  if(forward>85&&!c.offroad&&!c.boosting)for(const rival of race.cars){
    if(rival===c||rival.finished)continue;
    const dx=rival.x-c.x,dy=rival.y-c.y,ahead=dx*Math.cos(c.angle)+dy*Math.sin(c.angle),across=-dx*Math.sin(c.angle)+dy*Math.cos(c.angle);
    if(ahead>22&&ahead<100&&Math.abs(across)<16&&Math.abs(angleDiff(rival.angle,c.angle))<.45){c.drafting=true;c.boost=clamp(c.boost+dt*.045,0,1);break;}
  }
  let force=input.gas?spec.accel:0;
  if(input.brake) force-=forward>8?210:70;
  if(c.boosting) {force+=125;c.boost=Math.max(0,c.boost-dt*.27);}
  forward+=force*dt;
  forward*=Math.exp(-(input.gas?.095:.36)*dt);
  if(c.offroad) forward*=Math.exp(-1.6*dt);
  if(slipMode) forward*=Math.exp(-.23*dt);
  forward=clamp(forward,-55,spec.max*(c.boosting?1.29:1));
  // Lateral inertia is retained while the car rotates, then tire grip resolves it.
  lateral-=steering*forward*dt*(slipMode?1.8:1);
  lateral*=Math.exp(-(slipMode?1.6:spec.grip)*(c.offroad?.65:1)*dt);
  c.vx=Math.cos(c.angle)*forward-Math.sin(c.angle)*lateral;
  c.vy=Math.sin(c.angle)*forward+Math.cos(c.angle)*lateral;
  c.x+=c.vx*dt;c.y+=c.vy*dt;c.slip=Math.abs(lateral);
  if(road.distance>track.width+22) {
    const nx=(c.x-road.x)/(road.distance||1),ny=(c.y-road.y)/(road.distance||1);
    c.x=road.x+nx*(track.width+21);c.y=road.y+ny*(track.width+21);
    const outward=c.vx*nx+c.vy*ny;
    if(outward>0) {c.vx-=nx*outward*1.3;c.vy-=ny*outward*1.3;}
    if(c.id===0&&Math.abs(forward)>60) {race.shake=Math.max(race.shake,2);race.flash=.12;}
  }
  const isDrifting=c.slip>14&&forward>65&&!c.offroad;
  if(isDrifting) {c.drift+=dt;c.driftBank+=dt*(.07+Math.min(c.slip,80)*.001);c.driftTotal+=dt;}
  else if(c.drift>0) {
    if(c.drift>.25) {c.boost=clamp(c.boost+c.driftBank,0,1);if(c.id===0){race.message=`CLEAN SLIDE +${Math.round(c.driftBank*100)} BOOST`;race.messageTime=1.4;}}
    c.drift=0;c.driftBank=0;
  }
  // Ordered quarter checkpoints prevent finish-line oscillation and shortcut laps.
  const n=nearest(track,c.x,c.y),delta=mod(n.s-c.s+track.length/2,track.length)-track.length/2;
  c.s=n.s;c.unwrapped+=delta;c.progress=c.unwrapped;
  if(c.unwrapped>=c.nextCheckpoint&&delta>0) {
    c.nextCheckpoint+=track.length/4;
    if(c.nextCheckpoint>track.length && c.unwrapped>=track.length*(c.lap+1)) {
      c.lap++;c.lapTimes.push(race.elapsed-c.lastLapTime);c.lastLapTime=race.elapsed;
      if(c.id===0){race.bestLap=Math.min(...c.lapTimes);race.message=c.lap===2?'FINAL LAP':'LAP '+(c.lap+1);race.messageTime=2;}
      if(c.lap>=3){c.finished=true;c.finishTime=race.elapsed;race.finishOrder.push(c.id);}
    }
  }
  if(c.slip>11&&forward>45&&!c.offroad) {
    for(const side of [-1,1]) race.skids.push({x:c.x-Math.cos(c.angle)*9-Math.sin(c.angle)*side*6,y:c.y-Math.sin(c.angle)*9+Math.cos(c.angle)*side*6,angle:c.angle,life:7});
  }
  if((c.offroad&&forward>45)||isDrifting||c.boosting) {
    race.particles.push({x:c.x-Math.cos(c.angle)*15,y:c.y-Math.sin(c.angle)*15,vx:-c.vx*.12+Math.sin(race.elapsed*114+c.id)*14,vy:-c.vy*.12+Math.cos(race.elapsed*91)*14,life:c.boosting?.22:.65,max:c.boosting?.22:.65,color:c.boosting?'#ffb35b':c.offroad?'#bfae87':'#d6dfd0',size:c.boosting?4:3});
  }
}
export function stepRace(race,input,dt) {
  if(race.state==='finished'||race.state==='paused')return;
  if(race.state==='countdown') {race.countdown-=dt;if(race.countdown<=0)race.state='racing';return;}
  race.elapsed+=dt;race.messageTime=Math.max(0,race.messageTime-dt);race.flash=Math.max(0,race.flash-dt);race.shake*=Math.exp(-dt*9);
  for(const c of race.cars) if(!c.finished)vehicleStep(race,c,c.id===0?input:rivalInput(race,c,dt),dt);
  for(let i=0;i<race.cars.length;i++)for(let j=i+1;j<race.cars.length;j++) {
    const a=race.cars[i],b=race.cars[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),r=15;
    if(d<r&&d>.001) {
      const nx=dx/d,ny=dy/d,overlap=(r-d)/2;a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
      const impulse=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(impulse>0){a.vx-=nx*impulse*.6;a.vy-=ny*impulse*.6;b.vx+=nx*impulse*.6;b.vy+=ny*impulse*.6;if(a.id===0&&impulse>25){race.shake=2;a.collisions++;}}
    }
  }
  for(const p of race.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}race.particles=race.particles.filter(p=>p.life>0).slice(-350);
  for(const s of race.skids)s.life-=dt;race.skids=race.skids.filter(s=>s.life>0).slice(-1800);
  if(race.player.finished)race.state='finished';
}
export function resetCar(race) {
  const c=race.player,p=atDistance(race.track,c.s);Object.assign(c,{x:p.x,y:p.y,angle:p.angle,vx:0,vy:0,drift:0,driftBank:0});
  race.message='BACK ON THE ASPHALT';race.messageTime=1.5;
}
export function standings(race) {return [...race.cars].sort((a,b)=>a.finished&&b.finished?a.finishTime-b.finishTime:a.finished?-1:b.finished?1:b.progress-a.progress);}
