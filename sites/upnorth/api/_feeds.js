'use strict';
const region=require('./_region.json');
const bridgeNotice=require('../bridge');
const {tonightET}=require('../night');
const ET='America/Detroit', HOUR=3600000, NWS='https://api.weather.gov', MDOT='https://up906-mdot-proxy.blomblog.workers.dev';
const SWPC='https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';
const LSR='https://www.weather.gov/source/crh/lsr_snow.geojson';
const CONDITIONS='https://www.mackinacbridge.org/fares-traffic/conditions/';
const STATUS='https://www.mackinacbridge.org/wp-json/wp/v2/pages?slug=conditions&per_page=1';
const recent=(iso,age=3*HOUR,now=Date.now())=>{const elapsed=now-Date.parse(iso);return elapsed>=-600000&&elapsed<age};
const calendar=(time=Date.now(),zone=ET)=>new Date(time).toLocaleDateString('en-CA',{timeZone:zone});
const distance=(a,b)=>Math.hypot((b.lat-a.lat)*69,(b.lon-a.lon)*48);
const memory=new Map();
// Only allow fixed sources derived from the region file. Coalesce parallel requests.
async function get(url,ttl=90000,timeout=3800){
  const entry=memory.get(url);
  if(entry?.expires>Date.now())return entry.promise;
  const promise=(async()=>{
    try{
      const r=await fetch(url,{headers:{'User-Agent':region.name+' (https://'+region.domain+')'},signal:AbortSignal.timeout(timeout)});
      if(!r.ok)return null;
      return {data:url===CONDITIONS?await r.text():await r.json(),checked:new Date().toISOString()};
    }catch{return null}
  })();
  const next={expires:Date.now()+ttl,promise};
  memory.set(url,next);
  if(!await promise)next.expires=Date.now()+15000;
  return promise;
}
function nwsWindToMph(measurement) {
  if (measurement?.value == null || !Number.isFinite(Number(measurement.value))) return null;
  const value = Number(measurement.value), unit = String(measurement.unitCode || '');
  if (/km_h|km\/h/i.test(unit)) return Math.round(value * 0.621371);
  if (/m_s|m\/s/i.test(unit)) return Math.round(value * 2.23694);
  if (/mi_h|mph/i.test(unit)) return Math.round(value);
  if (/\bkt\b|knots?|wmoUnit:kn/i.test(unit)) return Math.round(value * 1.15078);
  return null;
}
function observation(p,station){
  const temp=p?.temperature?.value;
  if(!Number.isFinite(temp)||!recent(p.timestamp))return null;
  return {station,at:p.timestamp,temp:Math.round(/degF/.test(p.temperature.unitCode)?temp:temp*1.8+32),
    wind:nwsWindToMph(p.windSpeed),gust:nwsWindToMph(p.windGust),desc:p.textDescription||'',
    visibility:Number.isFinite(p.visibility?.value)?p.visibility.value/1609.344:null};
}
async function current(id){
  const o=await get(NWS+'/stations/'+id+'/observations/latest',300000);
  return observation(o?.data?.properties,id);
}
async function forecast(town){
  const f=await get(NWS+'/gridpoints/'+town.grid+'/forecast',600000);
  const p=f?.data?.properties;
  if(!recent(p?.generatedAt||p?.updateTime,24*HOUR)||!Array.isArray(p.periods))return null;
  const periods=p.periods.filter(d=>d&&Date.parse(d.endTime)>Date.now()&&Number.isFinite(d.temperature)&&d.temperatureUnit==='F');
  if(!periods.length||Date.parse(periods[0].startTime)>Date.now()+HOUR*12)return null;
  return {at:p.updateTime||p.generatedAt,periods:periods.slice(0,10)};
}
function parseBridge(reply){
  const html=typeof reply?.data==='string'?reply.data:reply?.data?.[0]?.content?.rendered;
  const b=bridgeNotice(html);
  // The WordPress modification time belongs to the page template. Use the
  // Authority's printed time and infer the year across New Year's Eve.
  const m=b.issued?.match(/, (\w+) (\d+)\s*[-–]\s*(\d+):(\d+)\s*([AP]M)/i);
  if(!m)return null;
  const yr=Number(calendar().slice(0,4));
  const dates=[yr-1,yr,yr+1].map(y=>{
    const wall=Date.parse(m[1]+' '+m[2]+', '+y+' '+m[3]+':'+m[4]+' '+m[5]+' UTC');
    if(!Number.isFinite(wall))return 0;
    const daylight=new Date(wall+5*HOUR).toLocaleTimeString('en-US',{timeZone:ET,timeZoneName:'short'}).endsWith('EDT');
    return wall+(daylight?4:5)*HOUR;
  });
  const at=dates.find(t=>t<=Date.now()+600000 && Date.now()-t<30*60000);
  return b.ok&&at?{...b,at:new Date(at).toISOString(),checked:reply.checked}:null;
}
async function authorityStatus(request=get){
  // WordPress and its public conditions page are both maintained by MBA.
  // Do not replace an unfamiliar, ambiguous or stale posted notice with a
  // potentially contradictory clear indication from another representation.
  const reply=await request(STATUS,60000,7500);
  const html=reply?.data?.[0]?.content?.rendered;
  if(typeof html==='string'&&/\bStatus:/i.test(html))return parseBridge(reply);
  const fallback=await request(CONDITIONS,60000,5500);
  if(typeof fallback?.data!=='string')return null;
  const section=fallback.data.match(/<h2\b[^>]*class=["']status["'][^>]*>\s*Status:\s*<\/h2>\s*<h3\b[^>]*class=["']status["'][^>]*>[\s\S]{1,210}?<\/h3>\s*<div\b[^>]*class=["']date["'][^>]*>[^<]{1,90}<\/div>/i);
  return section?parseBridge({data:section[0],checked:fallback.checked}):null;
}
function roads(data){
  if(!data?.ok||data.region!==region.region||!recent(data.updated,30*60000)||
     !Array.isArray(data.incidents)||!Array.isArray(data.construction))return null;
  const items=[...data.incidents.map(x=>({...x,group:'Incident'})),...data.construction.map(x=>({...x,group:'Road work'}))];
  if(items.some(x=>!x.route||!x.description))return null;
  return {at:data.updated,items:items.map(x=>({...x,blocked:/all-lanes-closed|full closure|total closure|road closed/i.test(x.type+' '+x.description)}))};
}
const countyNames=new Set(region.countyPoints.map(c=>c.name.toLowerCase()));
if(region.up)countyNames.add('mackinac');
function parseAlerts(reply,town){
  const feed=reply?.data;
  if(!Array.isArray(feed?.features)||feed.features.some(x=>!x?.properties?.event||!Number.isFinite(Date.parse(x.properties.expires))||!x.properties.status)||
     (feed.updated&&!recent(feed.updated,30*60000)))return null;
  const items=feed.features.map(f=>f.properties).filter(p=>Date.parse(p.expires)>Date.now()&&p.status==='Actual'&&p.messageType!=='Cancel')
    .map(p=>{
      const areas=String(p.areaDesc||'').toLowerCase().split(/[,;]/).map(a=>a.trim().replace(/ county$/,''));
      const contains=name=>areas.some(a=>a===name||a.endsWith(' '+name));
      const statewide=/civil emergency|shelter in place|evacuation immediate|child abduction/i.test(p.event);
      const local=contains(town.county.toLowerCase());
      const codes=p.geocode?.UGC||[];
      const inRegion=codes.some(code=>/^MIZ/.test(code)&&(region.up?/^(00[1-9]|01[0-5]|08[6-9]|09[0-7])$/:/^(01[6-8]|02[0-9]|03[0-9]|04[01]|09[89])$/).test(code.slice(3)));
      return {event:p.event,area:p.areaDesc,expires:p.expires,sent:p.sent,headline:p.headline,instruction:p.instruction,
        severe:['Severe','Extreme'].includes(p.severity)||/warning/i.test(p.event),local,include:statewide||local||inRegion||[...countyNames].some(contains)};
    }).filter(x=>x.include).sort((a,b)=>Number(b.severe)-Number(a.severe)||Number(b.local)-Number(a.local));
  return {at:feed.updated||reply.checked,items};
}
function roadRisk(o){
  if(!o)return null;
  if((o.visibility!=null&&o.visibility<0.5)||/heavy snow|freezing rain|blizzard|ice pellets/i.test(o.desc)||o.gust>=45)return 'Difficult weather';
  if((o.visibility!=null&&o.visibility<3)||/snow|fog|freezing|sleet/i.test(o.desc)||o.wind>=25||o.gust>=35)return 'Use caution';
  return 'Lower weather risk';
}
async function gauge(id,product){
  const url='https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?station='+id+'&product='+product+
    '&units=english&time_zone=gmt&format=json&date=latest&application='+region.domain.split('.')[0]+(product==='water_level'?'&datum=IGLD':'');
  const r=(await get(url,300000))?.data?.data?.at(-1);
  if(!r?.t)return null;
  const at=r.t.replace(' ','T')+'Z', value=parseFloat(product==='wind'?r.s:r.v);
  if(!recent(at)||!Number.isFinite(value))return null;
  return {at,value,dir:r.dr,gust:parseFloat(r.g)};
}
function snowReports(feed,town){
  if(!Array.isArray(feed?.features)||!recent(feed.generation_time,6*HOUR))return null;
  const points=feed.features.flatMap(row=>{
    const p=row?.properties,c=row?.geometry?.coordinates;
    if(p?.state!=='MI'||!c||!p.location||!/^([0-9]+(\.[0-9]+)?|T)$/.test(p.amount))return [];
    const at=Number(p.valid_time)*1000;
    if(!Number.isFinite(at)||at>Date.now()||Date.now()-at>24*HOUR)return [];
    const pos={lat:c[1],lon:c[0]};
    const nearest=region.countyPoints.reduce((n,b)=>distance(n,pos)<distance(b,pos)?n:b);
    if(distance(nearest,pos)>48|| (region.up ? (pos.lat<45.79 && pos.lon>-86) : (pos.lat>45.8||pos.lat<43.75||pos.lon< -86.65)))return [];
    return [{place:p.location,amount:p.amount,at:new Date(at).toISOString(),miles:distance(town,pos)}];
  }).sort((a,b)=>a.miles-b.miles||Date.parse(b.at)-Date.parse(a.at));
  return {at:feed.generation_time,items:points.slice(0,45)};
}
function aurora(feed){
  if(!Array.isArray(feed))return null;
  const night=tonightET().kp;
  const levels=feed.filter(x=>{const t=Date.parse(x?.time_tag+'Z');return x&&x.observed!=='observed'&&Number.isFinite(x.kp)&&t<night.end&&t+3*HOUR>Math.max(Date.now(),+night.start)});
  return levels.length?Math.max(...levels.map(x=>x.kp)):null;
}
async function marine(){
  const season=Number(calendar().slice(5,7)),open=season>=5&&season<=10;
  const [buoys,lakes]=await Promise.all([open?get(MDOT+'/buoys?region='+region.region,600000):null,
    Promise.all(region.lakes.map(async c=>{
      const [level,water]=await Promise.all([gauge(c.coops,'water_level'),open?gauge(c.coops,'water_temperature'):null]);
      return {...c,level,water};
    }))]);
  const raw=buoys?.data;
  const buoy=(key,name)=>{
    if(!open||!raw?.ok||raw.region!==region.region)return null;
    const b=raw.buoys?.[key]||raw.lakes?.[name];
    return b?.ok&&recent(b.time)?b:null;
  };
  return {open,lakes:lakes.map(c=>({...c,buoy:buoy(c.buoy,c.name)})),beaches:open?region.beaches.map(c=>{
    const b=buoy(c.id);
    return {...c,water:c.src==='coops'?lakes.find(l=>l.coops===c.id)?.water:
      Number.isFinite(b?.water_temp_f)?{at:b.time,value:b.water_temp_f}:null};
  }).filter(c=>c.water):[]};
}
async function load(view,town){
  const jobs={},full=['today','sources','health'].includes(view),month=+calendar().slice(5,7);
  if(full||view==='bridge'||view==='roads')jobs.bridge=authorityStatus();
  if(full||view==='roads'||view==='weather') {
    jobs.observation=current(town.station);
    jobs.alerts=get(NWS+'/alerts/active?area=MI',90000).then(r=>parseAlerts(r,town));
  }
  if(full||view==='weather')jobs.forecast=forecast(town);
  if(full||view==='roads')jobs.roads=get(MDOT+'/events?region='+region.region,120000).then(r=>roads(r?.data));
  if(full||view==='weather')jobs.sky=get(SWPC,600000);
  if(full||view==='bridge')jobs.wind=gauge('9075080','wind');
  if((full||view==='weather')&&(month<=4||month>=11))jobs.snow=get(LSR,600000).then(r=>snowReports(r?.data,town));
  if(view==='boats')jobs.marine=marine();
  if(view==='roads')jobs.stations=Promise.all([...new Set(region.roads.flatMap(r=>r.stations))].map(current));
  const data={};
  await Promise.all(Object.keys(jobs).map(async k=>{try{data[k]=await jobs[k]}catch{data[k]=null}}));
  if('sky' in data){
    data.kp=aurora(data.sky?.data);
    data.kpChecked=data.sky?.checked;
    delete data.sky;
  }
  return data;
}
module.exports={region,ET,HOUR,calendar,distance,recent,nwsWindToMph,observation,parseBridge,authorityStatus,roads,parseAlerts,roadRisk,snowReports,aurora,load};
