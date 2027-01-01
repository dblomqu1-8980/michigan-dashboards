'use strict';
const watch=require('./_watch');
const {preferences}=require('./_matches');
const metrics=require('./_watch-metrics');
const rates=new Map();
function limited(req,now){
  const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'').split(',')[0];
  if(rates.size>3000)rates.clear();
  const prev=rates.get(ip);
  if(!prev||now-prev.at>60000){rates.set(ip,{at:now,n:1});return false}
  return ++prev.n>30;
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const reply=(code,payload={})=>res.status(code).json(payload);
  const now=Date.now();
  if(!watch.ready())return reply(503,{ready:false});
  try{
    if(req.method==='GET'){
      const {state}=await watch.read();
      return reply(200,{ready:true,key:process.env.ALERTS_VAPID_PUBLIC,monitor:state.monitor});
    }
    if(req.method!=='POST')return reply(405);
    if(![watch.site,'https://www.906dashboard.com'].includes(req.headers.origin)||
        !/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(403);
    if(limited(req,now))return reply(429);
    if(!req.body||JSON.stringify(req.body).length>4096)return reply(400);
    const {action,subscription,prefs}=req.body;
    if(action==='tap'){
      const {receipt}=req.body;
      if(typeof receipt!=='string'||!/^[A-Za-z0-9_-]{32}$/.test(receipt))return reply(400);
      await watch.change(s=>metrics.tap(s,receipt));
      return reply(200,{ok:true});
    }
    const d=watch.device(subscription);
    if(!d)return reply(400);
    const {id}=d;
    if(action==='status'){
      const {state}=await watch.read();
      return reply(200,{prefs:state.devices[id]?.prefs||null});
    }
    if(action==='stop'){
      await watch.change(s=>{if(!s.devices[id])return {unchanged:true};metrics.subscription(s,id,null,now)});
      return reply(200,{stopped:true});
    }
    if(action==='save'){
      const p=preferences(prefs);
      if(!p)return reply(400);
      await watch.change(s=>{
        const prior=s.devices[id];
        metrics.subscription(s,id,{subscription:d.subscription,prefs:p,updated:now,sent:prior?.sent||{},test:prior?.test||0},now);
      });
      return reply(200,{prefs:p});
    }
    if(action==='test'){
      const claim=await watch.change(s=>{
        const item=s.devices[id];
        if(!item||now-item.test<60000)return {unchanged:true,code:item?429:404};
        item.test=now;
        return {code:200};
      });
      if(claim.code!==200)return reply(claim.code);
      const outcome=await watch.deliver(d.subscription,{type:'test',id:'test',title:'906 test notification',
        body:'Your device can receive viewing alerts. Tap to manage them.',expires:now+120000});
      if(outcome==='gone')await watch.change(s=>{metrics.subscription(s,id,null,now)});
      return reply(outcome==='accepted'?200:outcome==='gone'?410:502,{outcome});
    }
    return reply(400);
  }catch{console.error('906 alert settings operation failed');return reply(503,{ready:false})}
};
