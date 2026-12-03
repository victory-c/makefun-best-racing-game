// SPDX-License-Identifier: MIT
// Original procedural coastal art. Cached once per circuit, no images or external assets.
import {atDistance} from './track.js';
export function line(ctx,points,color,width=1) {
  ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
export function text(ctx,value,x,y,size=12,color='#d8dfc7',align='left') {
  ctx.font=`${size>=20?'bold ':''}${size}px Arial`;ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y);
}
function ribbon(ctx,track,width,color) {
  ctx.beginPath();track.samples.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.lineWidth=width;ctx.lineJoin='round';ctx.strokeStyle=color;ctx.stroke();
}
function building(ctx,x,y,w,h,color,angle=0) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#173c3f55';ctx.fillRect(9,12,w,h);
  ctx.fillStyle='#566c61';ctx.fillRect(0,5,w,h);ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#ffffff22';ctx.strokeRect(2,2,w-4,h-4);ctx.strokeStyle='#1c3e3933';
  for(let i=7;i<w;i+=9)line(ctx,[[i,3],[i,h-3]],'#173c3933');ctx.restore();
}
function turbine(ctx,x,y,angle) {
  line(ctx,[[x+3,y+5],[x+30,y+30]],'#082d3338',5);line(ctx,[[x,y+25],[x,y-6]],'#b9c9b5',5);
  ctx.save();ctx.translate(x,y-9);ctx.rotate(angle);for(let i=0;i<3;i++){ctx.rotate(Math.PI*2/3);line(ctx,[[0,0],[5,-6],[1,-32]],'#e1e3c9',3);}ctx.restore();
  ctx.fillStyle='#efc17b';ctx.beginPath();ctx.arc(x,y-9,3,0,7);ctx.fill();
}
export function paintScenery(track) {
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=800;const c=canvas.getContext('2d');
  const sea=c.createLinearGradient(0,0,1280,800);sea.addColorStop(0,'#123d49');sea.addColorStop(.6,'#24626b');sea.addColorStop(1,'#123b49');c.fillStyle=sea;c.fillRect(0,0,1280,800);
  // Reproducible stippled sea and tide lines.
  let seed=90210;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<1800;i++){const x=rand()*1280,y=rand()*800;c.fillStyle=i%3?'#8fbead0b':'#071f2d12';c.fillRect(x,y,rand()*18+1,1);}
  for(let j=0;j<18;j++){c.beginPath();for(let x=0;x<=1280;x+=8){const y=j*51+Math.sin(x*.012+j)*12;x?c.lineTo(x,y):c.moveTo(x,y);}c.strokeStyle='#9cc5b50c';c.lineWidth=1;c.stroke();}
  // The raised salt island has a visible sea wall, foam fringe and sandy verge.
  ribbon(c,track,157,'#83afa16b');ribbon(c,track,146,'#326e6b');ribbon(c,track,135,'#b2b493');
  c.beginPath();track.samples.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fillStyle='#8c9b79';c.fill();
  ribbon(c,track,126,'#9aa183');
  // Salt evaporation beds make the infield immediately recognisable.
  const ponds=track.index===0?[[340,383,140,65],[490,347,111,87],[350,464,151,64],[520,460,120,72],[665,328,110,80],[855,432,134,66]]:[[320,370,140,68],[330,463,115,71],[470,432,125,80],[770,490,117,69],[885,469,104,71]];
  ponds.forEach(([x,y,w,h],i)=>{c.fillStyle='#697f69';c.fillRect(x-5,y-5,w+10,h+10);c.fillStyle=['#bad6bf','#afc8af','#b7c8ae','#d5d5b4'][i%4];c.fillRect(x,y,w,h);c.fillStyle='#f1edcc55';c.fillRect(x+4,y+4,w-8,3);line(c,[[x+w*.63,y+5],[x+w*.63,y+h-5]],'#e0dcc1',2);for(let n=0;n<20;n++){c.fillStyle='#ffffff12';c.fillRect(x+rand()*w,y+rand()*h,rand()*22,1);}});
  for(let i=0;i<85;i++){const x=230+rand()*830,y=215+rand()*355;const p=track.samples.reduce((a,b)=>(b.x-x)**2+(b.y-y)**2<(a.x-x)**2+(a.y-y)**2?b:a);if(Math.hypot(p.x-x,p.y-y)<76)continue;c.fillStyle='#d7d2ac22';c.fillRect(x,y,2,2);}
  // Concrete retaining edge, striped curbs and asphalt.
  ribbon(c,track,track.width*2+15,'#5e7067');ribbon(c,track,track.width*2+9,'#d5ceb1');
  for(let s=0;s<track.length;s+=14)for(const side of [-1,1]) {
    const a=atDistance(track,s,side*(track.width+1)),b=atDistance(track,s+10,side*(track.width+1));line(c,[[a.x,a.y],[b.x,b.y]],Math.floor(s/14)%2?'#d2c7aa':'#b76552',7);
  }
  ribbon(c,track,track.width*2-5,'#303d3d');ribbon(c,track,track.width*2-10,'#354344');
  // Asphalt aggregate follows a clipped road mask.
  const mask=document.createElement('canvas');mask.width=1280;mask.height=800;const m=mask.getContext('2d');
  for(let i=0;i<13000;i++){m.fillStyle=i%2?'#c4c1aa10':'#001c2118';m.fillRect(rand()*1280,rand()*800,1.5,1);}
  m.globalCompositeOperation='destination-in';ribbon(m,track,track.width*2-12,'#fff');c.drawImage(mask,0,0);
  c.setLineDash([12,23]);ribbon(c,track,1,'#bec4a63a');c.setLineDash([]);
  // Road direction stencils and braking boards, not a racing line assist.
  for(let s=200;s<track.length;s+=330) {
    const p=atDistance(track,s);c.save();c.translate(p.x,p.y);c.rotate(p.angle);line(c,[[-10,-5],[0,0],[-10,5]],'#d4d5b04a',2);c.restore();
    const q=atDistance(track,s-50,-track.width-16);c.save();c.translate(q.x,q.y);c.rotate(p.angle+Math.PI/2);c.fillStyle='#e0dcc3';c.fillRect(-9,-6,18,12);text(c,'50',0,3,8,'#2f4845','center');c.restore();
  }
  // Distinct finish strip and trackside grid markers.
  const start=atDistance(track,0);c.save();c.translate(start.x,start.y);c.rotate(start.angle);
  for(let row=0;row<2;row++)for(let col=0;col<12;col++){c.fillStyle=(row+col)%2?'#e6dfc7':'#20383a';c.fillRect(row*6-6,(col-6)*6,6,6);}
  c.restore();
  for(let s=-20;s>-140;s-=37)for(const side of [-1,1]){const p=atDistance(track,s,side*13);c.save();c.translate(p.x,p.y);c.rotate(p.angle);line(c,[[10,-9],[-12,-9],[-12,9],[10,9]],'#d3d1b251',1);c.restore();}
  // Dockside architecture and a long marina jetty, all original vector geometry.
  line(c,[[1182,460],[1234,503],[1249,615]],'#0e333855',16);line(c,[[1178,455],[1230,498],[1245,610]],'#8d9e88',11);
  for(let i=0;i<7;i++)line(c,[[1230+i*2,507+i*14],[1209+i*2,516+i*14]],'#929e86',4);
  for(let i=0;i<3;i++){c.save();c.translate(1210+i*5,530+i*26);c.rotate(-.45);c.fillStyle='#1b3f4355';c.fillRect(-8,3,17,32);c.fillStyle=['#ded9bb','#c77961','#adc7ba'][i];c.beginPath();c.moveTo(-6,13);c.lineTo(-6,-10);c.quadraticCurveTo(0,-24,6,-10);c.lineTo(6,13);c.closePath();c.fill();c.fillStyle='#31585b';c.fillRect(-4,-5,8,8);c.restore();}
  building(c,55,177,87,32,'#b6b499',.14);building(c,68,217,55,23,'#b96f54',.14);
  building(c,995,684,95,27,'#bf8b60',-.08);building(c,991,722,59,21,'#6b8f84',-.08);
  building(c,445,219,44,17,'#d3c5a3',-.1);
  for(const [x,y] of [[62,359],[72,438],[1178,155],[1091,122],[265,733]])turbine(c,x,y,x*.034);
  // Salt heaps and a small loading crane.
  for(const [x,y,r] of [[729,463,23],[765,468,18],[705,469,14]]){c.fillStyle='#4c655647';c.beginPath();c.ellipse(x+7,y+7,r,r*.55,0,0,7);c.fill();c.fillStyle='#d8d9b7';c.beginPath();c.moveTo(x-r,y+7);c.lineTo(x,y-r);c.lineTo(x+r,y+7);c.closePath();c.fill();c.fillStyle='#eeebcc';c.beginPath();c.moveTo(x-r,y+7);c.lineTo(x,y-r);c.lineTo(x-2,y+6);c.fill();}
  line(c,[[804,459],[804,413],[750,413]],'#cfb36e',4);line(c,[[804,446],[777,413]],'#cfb36e',2);line(c,[[752,413],[752,440]],'#344d46',1);
  text(c,'S A L T   /   W O R K S',490,588,13,'#d9d4ad99','center');text(c,'EVAPORATION ZONE 04',418,420,7,'#53786e','center');
  // Start gantry stands beside, not across, the visible checkered line.
  const g=atDistance(track,0,-track.width-15);c.save();c.translate(g.x,g.y);c.rotate(start.angle+Math.PI);c.fillStyle='#11383d';c.fillRect(-70,-11,140,23);text(c,'S A L T S H I F T',0,5,12,'#f4c684','center');c.restore();
  if(track.night){c.fillStyle='#0d1c4666';c.fillRect(0,0,1280,800);}
  const vignette=c.createRadialGradient(640,380,260,640,400,820);
  vignette.addColorStop(0,'#041c2000');vignette.addColorStop(1,'#031c2855');c.fillStyle=vignette;c.fillRect(0,0,1280,800);
  return canvas;
}
