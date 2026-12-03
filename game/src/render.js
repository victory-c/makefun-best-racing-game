// SPDX-License-Identifier: MIT
// Layered miniature motorsport rendering: suspension shadows, tire smoke and blue-hour lighting.
import {paintScenery,line,text} from './scenery.js';
import {atDistance} from './track.js';
function paintSkids(ctx,skids,center=null){
  // Batch tire marks into three fading paths instead of thousands of canvas state changes.
  const visible=center?skids.filter(s=>Math.abs(s.x-center.x)<110&&Math.abs(s.y-center.y)<110):skids;
  ctx.lineWidth=2;
  for(let bucket=0;bucket<3;bucket++){
    ctx.beginPath();
    for(const s of visible)if(Math.min(2,Math.floor(s.life/2.34))===bucket){
      const dx=Math.cos(s.angle)*3,dy=Math.sin(s.angle)*3;
      ctx.moveTo(s.x-dx,s.y-dy);ctx.lineTo(s.x+dx,s.y+dy);
    }
    ctx.strokeStyle=['#15272c12','#15272c28','#15272c44'][bucket];ctx.stroke();
  }
}
export class Renderer {
  constructor(canvas,track){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.setTrack(track);}
  setTrack(track){this.track=track;this.background=paintScenery(track);}
  car(c,time,player=false) {
    const ctx=this.ctx,s=c.spec,w=s.width,l=s.length;
    ctx.save();ctx.translate(c.x+3,c.y+5);ctx.rotate(c.angle);ctx.fillStyle='#031d2580';ctx.beginPath();ctx.roundRect(-l/2,-w/2,l+2,w+1,4);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.angle);
    if(c.boosting){const len=14+Math.sin(time*91)*6;ctx.fillStyle='#ffb451';ctx.beginPath();ctx.moveTo(-l/2, -4);ctx.lineTo(-l/2-len,0);ctx.lineTo(-l/2,4);ctx.fill();ctx.fillStyle='#fff0ba';ctx.fillRect(-l/2-6,-2,7,4);}
    ctx.fillStyle='#152d30';for(const x of [-l*.3,l*.29])for(const y of [-w*.5,w*.5]){ctx.save();ctx.translate(x,y);if(x>0)ctx.rotate(c.steer*.35);ctx.fillRect(-4,-2.2,8,4.4);ctx.restore();}
    ctx.fillStyle=c.color;ctx.beginPath();ctx.roundRect(-l/2,-w/2,l,w,c.spec.name==='BARGE'?2:5);ctx.fill();
    ctx.fillStyle='#ffffff45';ctx.fillRect(-l/2+3,-w/2+1,l-7,2);
    ctx.fillStyle='#102d37';ctx.beginPath();ctx.roundRect(-l*.24,-w*.35,l*.46,w*.70,2);ctx.fill();
    ctx.fillStyle='#7eaaa8';ctx.fillRect(l*.08,-w*.30,l*.12,w*.6);ctx.fillStyle=c.color;ctx.fillRect(-l*.15,-w*.28,l*.20,w*.56);
    if(c.spec.name==='NEEDLE'){
      ctx.fillStyle='#183940';ctx.beginPath();ctx.moveTo(l*.21,-w*.33);ctx.lineTo(l*.44,0);ctx.lineTo(l*.21,w*.33);ctx.closePath();ctx.fill();
    }else if(c.spec.name==='BARGE'){
      ctx.strokeStyle='#294b43';ctx.lineWidth=1;for(let x=-10;x<0;x+=3)line(ctx,[[x,-w*.3],[x,w*.3]],'#294b43',1);
      ctx.fillStyle='#253f3d';ctx.fillRect(l*.22,-w*.35,3,w*.7);
    }
    ctx.fillStyle='#e9eed3';ctx.fillRect(l/2-3,-w/2+2,3,3);ctx.fillRect(l/2-3,w/2-5,3,3);
    ctx.fillStyle='#db6f5d';ctx.fillRect(-l/2,-w/2+2,2,3);ctx.fillRect(-l/2,w/2-5,2,3);
    ctx.fillStyle='#173137';ctx.fillRect(-l/2+1,-w/2-1,3,w+2);
    ctx.font='bold 6px Arial';ctx.textAlign='center';ctx.fillStyle='#203e40';ctx.save();ctx.rotate(Math.PI/2);ctx.fillText(c.id===0?'07':String(11+c.id),0,-l*.29);ctx.restore();
    ctx.restore();
    if(this.track.night) {
      ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.angle);const g=ctx.createLinearGradient(8,0,105,0);g.addColorStop(0,'#f6e8a51f');g.addColorStop(1,'#e8ecb100');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(10,-6);ctx.lineTo(105,-30);ctx.lineTo(105,30);ctx.lineTo(10,6);ctx.fill();ctx.restore();
    }
    if(player){ctx.fillStyle='#ffcf86';ctx.beginPath();ctx.moveTo(c.x,c.y-24);ctx.lineTo(c.x-4,c.y-30);ctx.lineTo(c.x+4,c.y-30);ctx.closePath();ctx.fill();text(ctx,'YOU',c.x,c.y-35,8,'#fff1c8','center');}
  }
  cockpit(race,time) {
    const ctx=this.ctx,p=race.player,x=350,y=366,w=270,h=151;
    ctx.save();ctx.fillStyle='#041c2855';ctx.fillRect(x+3,y-15,w+8,h+45);ctx.fillStyle='#102e34';ctx.fillRect(x-4,y-22,w+8,h+45);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.translate(x+w/2,y+h*.62);ctx.scale(2.35,2.35);ctx.rotate(-p.angle-Math.PI/2);ctx.translate(-p.x,-p.y);
    ctx.drawImage(this.background,0,0);

    paintSkids(ctx,race.skids,p);
    for(const car of race.cars)if(Math.hypot(car.x-p.x,car.y-p.y)<125)this.car(car,time,false);
    for(const v of race.particles)if(Math.abs(v.x-p.x)<110&&Math.abs(v.y-p.y)<110){ctx.globalAlpha=v.life/v.max*.5;ctx.fillStyle=v.color;ctx.beginPath();ctx.arc(v.x,v.y,v.size*(2-v.life/v.max),0,7);ctx.fill();}ctx.globalAlpha=1;
    ctx.restore();ctx.strokeStyle='#96b29b66';ctx.lineWidth=1;ctx.strokeRect(x-.5,y-.5,w+1,h+1);
    text(ctx,'● LIVE / DRIVER 07',x+6,y-7,9,'#edc58c');text(ctx,p.spec.name,x+w-6,y-7,9,'#a7c1b7','right');
    text(ctx,p.boosting?'BOOST ENGAGED':p.drift>.2?'REAR TIRES / SLIDING':p.drafting?'SLIPSTREAM / CHARGING':'TIRES / GRIP',x+6,y+h+14,8,'#b8cbb9');
    text(ctx,Math.round(Math.hypot(p.vx,p.vy)*1.15)+' KM/H',x+w-6,y+h+14,8,'#edc58c','right');ctx.restore();
  }
  draw(race,time,menu=false) {
    const c=this.ctx;c.save();
    const shake=race.shake;c.translate(Math.sin(time*127)*shake,Math.cos(time*103)*shake);
    c.drawImage(this.background,0,0);

    paintSkids(c,race.skids);
    for(const p of race.particles){c.globalAlpha=p.life/p.max*.5;c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.size*(2-p.life/p.max),0,7);c.fill();}c.globalAlpha=1;
    // The fixed, whole-course view keeps all rivals, shortcuts and the finish leg legible.
    for(const car of [...race.cars].sort((a,b)=>a.y-b.y))this.car(car,time,car.id===0&&!menu);
    const start=atDistance(this.track,0,-this.track.width-29);
    for(let i=0;i<3;i++){c.fillStyle=race.state==='countdown'&&race.countdown<3-i?'#e47b57':race.state==='racing'&&race.elapsed<2?'#b8df9b':'#355553';c.beginPath();c.arc(start.x-10+i*10,start.y,3,0,7);c.fill();}
    // Sea glints subtly animate without obscuring the circuit.
    for(let i=0;i<12;i++){const x=20+i*103,y=760+Math.sin(i*4+time*.4)*6;c.globalAlpha=.15+.1*Math.sin(time+i);line(c,[[x,y],[x+12,y]],'#c9dbbd',1);}c.globalAlpha=1;
    if(race.flash>0){c.fillStyle=`rgba(242,171,95,${race.flash*.7})`;c.fillRect(0,0,1280,800);}

    c.restore();
    if(!menu)this.cockpit(race,time);
  }
}
