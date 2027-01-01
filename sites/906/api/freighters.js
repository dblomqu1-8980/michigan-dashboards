'use strict';
// Only request fixed 30 km circles. Keep unrelated vessels and raw AIS data off the public endpoint.
// Ore dock center: OpenStreetMap way 216267672.
const areas=[
  ['Upper Harbor',46.57909,-87.38761],['Marquette east approach',46.72,-86.87],
  ['North of Marquette',46.96,-87.42],['Pictured Rocks',46.79,-86.16],
  ['Whitefish Point',46.9,-85.46],['Whitefish Bay',46.77,-84.95],
  ['Soo Locks',46.51,-84.35],['Eastern Keweenaw',47.3,-87.74],
  ['Duluth–Superior',46.8,-92.08]
];
const approach=require('./_soo');
const minute=60000,hour=60*minute;
const rad=d=>d*Math.PI/180;
function dockVector(lat,lon){
  const a=rad(lat),b=rad(areas[0][1]),delta=rad(areas[0][2]-lon);
  const y=Math.sin(delta)*Math.cos(b);
  const x=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(delta);
  const dot=Math.sin(a)*Math.sin(b)+Math.cos(a)*Math.cos(b)*Math.cos(delta);
  return {nm:3440.065*Math.atan2(Math.hypot(x,y),dot),bearing:Math.atan2(y,x)*180/Math.PI};
}
function boundForMarquette(route){
  // The part before '>' is the origin. Presque Isle alone is ambiguous on the Great Lakes.
  const dest=String(route||'').toUpperCase().split(/>|\bTO\b/).at(-1).replace(/[^A-Z0-9]/g,'');
  return /^(?:US)?(?:MQT|MARQUETTE|MARQUETTEUPPERHARBOR|MARQUETTEOREDOCK)(?:MI|MICHIGAN|USA)?$/.test(dest);
}
function crewEta(raw,at,nm){
  // AIS transmits UTC month/day and time without the year. Reject sentinel values and implausible dates.
  const m=/^(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(raw);
  if(!m)return null;
  const year=new Date(at).getUTCFullYear();
  for(const y of [year,year+1]){
    const t=Date.UTC(y,+m[1]-1,+m[2],+m[3],+m[4]);
    if(t<at+nm/25*hour||t>at+48*hour)continue;
    if(new Date(t).toISOString().slice(5,16).replace('T',' ')===raw)return t;
  }
  return null;
}
function summarize(batches,now){
  const newest=new Map(),ships=[];
  const sault={checked:now,available:0,total:1,localOK:false,localAt:null,ships:[]};
  const river=areas.findIndex(a=>a[0]==='Soo Locks');
  let available=0,localAt=null,localOK=false;
  batches.forEach((rows,i)=>{
    if(!Array.isArray(rows)||rows.length&&!rows.some(r=>r?.timestamp&&r.mmsi))return;
    available++;
    if(i===river){sault.available=1;sault.localOK=true}
    if(i===0)localOK=true;
    for(const r of rows){
      const at=Date.parse(r?.timestamp);
      if(!/^\d{9}$/.test(r?.mmsi)||!(at<=now+minute&&at>=now-90*minute)||
         !Number.isFinite(r.latitude)||!Number.isFinite(r.longitude)||
         r.latitude<46||r.latitude>48||r.longitude< -93||r.longitude> -83)continue;
      if(i===river)sault.localAt=Math.max(sault.localAt||0,at);
      if(i===0)localAt=Math.max(localAt||0,at);
      const id=String(r.mmsi);
      if(!newest.has(id)||at>newest.get(id).at)newest.set(id,{r,at,area:areas[i][0]});
    }
  });
  for(const {r,at,area} of newest.values()){
    const cargo=(r.type>=70&&r.type<=79)||(r.type===7&&r.dimensionToBow+r.dimensionToStern>=100);
    if(!cargo)continue;
    const {nm,bearing}=dockVector(r.latitude,r.longitude);
    const speed=Number.isFinite(r.speedOverGround)&&r.speedOverGround>=0&&r.speedOverGround<=35?r.speedOverGround:null;
    const course=r.courseOverGround;
    const moving=speed>=2&&![1,5,6].includes(r.navigationalStatus);
    const name=String(r.name||'').replace(/[^A-Za-z0-9 .'-]/g,'').trim().slice(0,32)||'Cargo vessel';
    if(sault.localOK&&area===areas[river][0]){
      const v=approach(r,{name,at,speed,moving},now);
      if(v)sault.ships.push(v);
    }
    const error=Number.isFinite(course)&&course>=0&&course<360?
      Math.abs((course-bearing+540)%360-180):Infinity;
    // Allow for the turn around Whitefish Point, but suppress ships sailing away.
    const aligned=moving&&error<=30;
    const near=nm<=0.33,declared=boundForMarquette(r.destination);
    if(!near&&!declared&&nm>3)continue;
    let eta=null,method=null;
    if(declared&&!near&&moving){
      eta=crewEta(r.estimatedTimeOfArrival,at,nm);
      if(eta)method='crew';
      else if(aligned&&nm<=16&&speed>=3){
        eta=at+Math.round(nm/speed*60)*minute;
        method='speed';
      }
    }
    ships.push({name,at,area,nm:+nm.toFixed(1),speed,near,declared,eta,method,
      eligible:!!eta&&eta>now&&now-at<=15*minute&&(aligned||nm>16&&method==='crew'&&error<=110)});
  }
  ships.sort((a,b)=>Number(b.near)-Number(a.near)||(a.eta??Infinity)-(b.eta??Infinity)||a.nm-b.nm);
  sault.ships.sort((a,b)=>(a.eta??Infinity)-(b.eta??Infinity)||a.nm-b.nm);
  return {checked:now,available,total:areas.length,localOK,localAt,ships,sault};
}
async function read([,lat,lon]){
  try{
    const res=await fetch('https://api.facha.dev/v1/ship/radius/'+lat+'/'+lon+'/30',{
      signal:AbortSignal.timeout(5900),headers:{'User-Agent':'906 Dashboard (https://906dashboard.com)'}
    });
    if(res.ok)return await res.json();
  }catch{}
  return null;
}
let cache;
module.exports=async(req,res)=>{
  if(!cache||cache.until<=Date.now()){
    cache={until:Date.now()+110000,promise:Promise.all(areas.map(read)).then(rows=>summarize(rows,Date.now()))};
  }
  const report=await cache.promise;
  res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage='+Math.max(1,Math.floor((report.checked+120000-Date.now())/1000)));
  res.status(200).json(report);
};
module.exports.summarize=summarize;
