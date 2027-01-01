'use strict';
// Approximate the bends on either side of the locks for shore viewing only.
// Reference points: https://www.law.cornell.edu/cfr/text/33/161.45
const lock=[46.5008,-84.3542];
const routes=[
  ['Downbound','Upper river',[lock,[46.503,-84.370],[46.504,-84.408],[46.463,-84.470],
    [46.448,-84.528],[46.510,-84.618],[46.622,-84.765]]],
  ['Upbound','Lower river',[lock,[46.502,-84.338],[46.487,-84.302],[46.435,-84.257],
    [46.392,-84.235],[46.336,-84.214]]]
];
const vector=(a,b)=>[(b[1]-a[1])*41.3,(b[0]-a[0])*60];
function approach(r,{name,at,speed,moving},now){
  // Ignore the AIS destination and ETA. Both can refer to a port beyond the locks.
  const point=[r.latitude,r.longitude],minute=60000;
  if(now-at>15*minute)return;
  const direct=Math.hypot(...vector(lock,point));
  if(direct<=0.65)return {name,at,speed,nm:+direct.toFixed(1),near:true,area:'Soo Locks',eta:null,eligible:false};
  const course=r.courseOverGround;
  if(!moving||!Number.isFinite(course)||course<0||course>=360)return;
  let best;
  for(const [direction,area,path] of routes){
    let along=0;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],[dx,dy]=vector(a,path[i]),[x,y]=vector(a,point);
      const length=Math.hypot(dx,dy);
      const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(length*length)));
      const offset=Math.hypot(x-t*dx,y-t*dy);
      const bearing=Math.atan2(-dx,-dy)*180/Math.PI;
      const error=Math.abs((course-bearing+540)%360-180);
      if(!best||offset<best.offset||offset===best.offset&&error<best.error)
        best={offset,error,direction,area,nm:along+t*length};
      along+=length;
    }
  }
  if(best.offset>0.85||best.error>50)return;
  const {nm,direction,area}=best;
  const eta=at+Math.round(nm/speed*60)*minute;
  if(eta<=now)return;
  return {name,at,speed,nm:+nm.toFixed(1),near:false,area,direction,eta,method:'river',eligible:true};
}
module.exports=approach;
