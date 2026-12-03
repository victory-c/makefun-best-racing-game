// SPDX-License-Identifier: MIT
// Closed Catmull-Rom circuits, arc-length sampling and nearest-road queries.
export const TRACKS = [
  { name:'THE SALTWORKS', subtitle:'18:42 / COASTAL ROUTE 01', width:40, night:false,
    points:[[420,665],[230,640],[135,525],[155,375],[270,295],[445,290],[520,164],[725,153],[813,290],[1035,282],[1145,405],[1100,553],[917,625],[753,536],[622,628]] },
  { name:'LOW TIDE', subtitle:'20:16 / COASTAL ROUTE 02', width:35, night:true,
    points:[[420,666],[218,634],[142,495],[204,326],[370,267],[405,151],[602,157],[702,269],[645,390],[828,405],[897,222],[1081,253],[1144,436],[1036,595],[840,635],[659,543]] },
];
export const mod = (n,m) => ((n%m)+m)%m;
export const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
export const angleDiff = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
function spline(a,b,c,d,t) {
  const t2=t*t,t3=t2*t;
  return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);
}
export function createTrack(index=0) {
  const spec=TRACKS[index], p=spec.points, samples=[];
  let length=0;
  for(let i=0;i<p.length;i++) for(let j=0;j<30;j++) {
    const a=p[mod(i-1,p.length)], b=p[i], c=p[(i+1)%p.length], d=p[(i+2)%p.length], t=j/30;
    const x=spline(a[0],b[0],c[0],d[0],t), y=spline(a[1],b[1],c[1],d[1],t);
    if(samples.length) length+=Math.hypot(x-samples.at(-1).x,y-samples.at(-1).y);
    samples.push({x,y,s:length});
  }
  length+=Math.hypot(samples[0].x-samples.at(-1).x,samples[0].y-samples.at(-1).y);
  for(let i=0;i<samples.length;i++) {
    const a=samples[mod(i-1,samples.length)],b=samples[(i+1)%samples.length];
    samples[i].angle=Math.atan2(b.y-a.y,b.x-a.x);
  }
  return {...spec,index,samples,length};
}
export function atDistance(track,d,lane=0) {
  const s=mod(d,track.length), pts=track.samples;
  let lo=0,hi=pts.length-1;
  while(lo<hi) {const mid=Math.ceil((lo+hi)/2);if(pts[mid].s<=s)lo=mid;else hi=mid-1;}
  const a=pts[lo],b=pts[(lo+1)%pts.length],end=lo===pts.length-1?track.length:b.s;
  const t=(s-a.s)/(end-a.s),angle=a.angle+angleDiff(b.angle,a.angle)*t;
  return {x:a.x+(b.x-a.x)*t-Math.sin(angle)*lane,y:a.y+(b.y-a.y)*t+Math.cos(angle)*lane,angle,s};
}
export function nearest(track,x,y) {
  let best=Infinity,bestIndex=0,bestT=0,bestX=0,bestY=0;
  const p=track.samples;
  for(let i=0;i<p.length;i++) {
    const a=p[i],b=p[(i+1)%p.length],dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1);
    const px=a.x+t*dx,py=a.y+t*dy,ds=(x-px)**2+(y-py)**2;
    if(ds<best){best=ds;bestIndex=i;bestT=t;bestX=px;bestY=py;}
  }
  // Only the winning segment needs an allocation, square root and angle calculation.
  const a=p[bestIndex],b=p[(bestIndex+1)%p.length],dx=b.x-a.x,dy=b.y-a.y;
  return {x:bestX,y:bestY,s:a.s+bestT*((bestIndex===p.length-1?track.length:b.s)-a.s),angle:Math.atan2(dy,dx),distance:Math.sqrt(best),side:Math.sign(dx*(y-bestY)-dy*(x-bestX))};
}
