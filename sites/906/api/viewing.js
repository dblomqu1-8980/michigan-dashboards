'use strict';
const {towns}=require('./_region.json');
const sunTimes=require('../sun');
const hour=3600000;
const kpURL='https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';
async function read(url){
  try{
    const r=await fetch(url,{headers:{'User-Agent':'906 Dashboard (https://906dashboard.com)'},signal:AbortSignal.timeout(6000)});
    if(r.ok)return await r.json();
  }catch{}
  return null;
}
function sky(data,now){
  const p=data?.properties,updated=Date.parse(p?.updateTime),out=[];
  if(!(now-updated>=-600000 && now-updated<24*hour) || !Array.isArray(p.skyCover?.values))return null;
  for(const row of p.skyCover.values){
    if(!Number.isFinite(row?.value)||row.value<0||row.value>100)continue;
    const [start,duration]=String(row.validTime).split('/');
    const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(duration);
    if(!m)continue;
    const from=Date.parse(start),to=from+((+m[1]||0)*24+(+m[2]||0)+(+m[3]||0)/60)*hour;
    if(to>from&&to>now&&from<now+48*hour)out.push([from,to,row.value]);
  }
  return out.length?{updated,periods:out}:null;
}
function levels(data,now){
  if(!Array.isArray(data))return [];
  const rows=data.map(x=>({at:Date.parse(String(x?.time_tag).replace(/Z?$/,'Z')),kp:x?.kp,type:x?.observed}))
    .filter(x=>Number.isFinite(x.kp)&&x.kp>=0&&x.kp<=9);
  // Predicted rows alone could be a leftover forecast from days ago.
  if(!rows.some(x=>['observed','estimated'].includes(x.type)&&x.at<=now&&now-x.at<=6*hour))return [];
  return rows.filter(x=>['predicted','estimated'].includes(x.type)&&x.at+3*hour>now&&x.at<now+48*hour)
    .map(x=>[x.at,x.at+3*hour,x.kp]);
}
function sun(t,now){
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:t.zone}).format(now);
  return [-1,0,1,2].map(offset=>{
    const s=sunTimes(new Date(Date.parse(day+'T12:00Z')+offset*24*hour),t.lat,t.lon);
    return [+s.sunrise,+s.sunset];
  });
}
module.exports=async(req,res)=>{
  const key=req.query.town||'marquette';
  if(typeof key!=='string'||!Object.hasOwn(towns,key))return res.status(400).json({error:'Unknown town'});
  const t=towns[key];
  const [forecast,weather]=await Promise.all([read(kpURL),read('https://api.weather.gov/gridpoints/'+t.grid)]);
  const now=Date.now(),clouds=sky(weather,now),kp=levels(forecast,now);
  res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage='+(clouds&&kp.length?300:30));
  res.status(200).json({key,name:t.name,zone:t.zone,checked:now,sun:sun(t,now),clouds,kp});
};
module.exports.parsers={sky,levels,sun};
