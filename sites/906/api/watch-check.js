'use strict';
const watch=require('./_watch');
const {matches}=require('./_matches');
const {towns}=require('./_region.json');
const metrics=require('./_watch-metrics');
const hour=3600000;
async function fetchData(path){
  try{
    const res=await fetch(watch.site+path,{signal:AbortSignal.timeout(12000),redirect:'error'});
    if(res.ok)return await res.json();
  }catch{}
  return null;
}
async function sources(devices){
  const keys=new Set(['marquette']);
  for(const {prefs} of Object.values(devices)){
    if(prefs.aurora&&Object.hasOwn(towns,prefs.town))keys.add(prefs.town);
    if(prefs.ship&&prefs.shipPort==='sault')keys.add('sault');
  }
  const weather={};
  const [fleet]=await Promise.all([fetchData('/api/freighters'),...[...keys].map(async key=>{
    weather[key]=await fetchData('/api/viewing?town='+key);
  })]);
  return {fleet,weather};
}
function reserve(s,data,now){
  metrics.prepare(s,now);
  const work=[],d=data.weather.marquette;
  s.monitor={checked:now,ais:!!data.fleet?.available&&Math.abs(data.fleet.checked-now)<=300000,
    aurora:!!(d?.kp?.length&&d?.clouds?.periods?.length)&&Math.abs(d.checked-now)<900000};
  for(const [id,item] of Object.entries(s.devices)){
    if(now-item.updated>365*24*hour){metrics.subscription(s,id,null,now);continue}
    for(const [k,t] of Object.entries(item.sent))if(t<=now)delete item.sent[k];
    const due=matches(item.prefs,data,now);
    const claimed=new Set();
    for(const msg of due){
      if(item.sent[msg.id]||claimed.has(msg.type))continue;
      claimed.add(msg.type);
      const until=now+(msg.type==='aurora'?36:12)*hour;
      item.sent[msg.id]=until;
      work.push({id,msg:metrics.reserve(s,id,msg,now),until,subscription:item.subscription});
    }
  }
  return work;
}
async function run(){
  const {state}=await watch.read(),data=await sources(state.devices);
  const jobs=await watch.change(s=>reserve(s,data,Date.now()));
  let failed=0;
  let accepted=0;
  for(let i=0;i<jobs.length;i+=12){
    const group=jobs.slice(i,i+12);
    const current=(await watch.read()).state;
    const results=[];
    await Promise.all(group.map(async j=>{
      const item=current.devices[j.id];
      if(!item||item.sent[j.msg.id]!==j.until||!matches(item.prefs,data,Date.now()).some(m=>m.id===j.msg.id)){
        results.push({...j,outcome:'skipped'});return;
      }
      const outcome=await watch.deliver(j.subscription,j.msg);
      if(outcome==='accepted')accepted++;
      if(outcome==='failed')failed++;
      results.push({...j,outcome});
    }));
    await watch.change(s=>{
      const now=Date.now();
      for(const {id,msg,until,outcome} of results){
        metrics.complete(s,msg.receipt,outcome,now);
        const item=s.devices[id];
        if(outcome==='accepted'||item?.sent[msg.id]!==until)continue;
        if(outcome==='gone')metrics.subscription(s,id,null,now);
        else delete item.sent[msg.id];
      }
    });
  }
  return {accepted,failed};
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  if(!watch.ready()||req.method!=='GET'||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)
    return res.status(401).json({ok:false});
  try{
    const out=await run();
    if(out.failed)console.warn('906 push service rejected a delivery');
    return res.status(200).json(out);
  }catch{console.error('906 background check failed');return res.status(503).json({ok:false})}
};
module.exports.reserve=reserve;
