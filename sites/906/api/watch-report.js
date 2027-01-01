'use strict';
const {timingSafeEqual}=require('node:crypto');
const watch=require('./_watch');
const {day,shift,validDay,report}=require('./_watch-metrics');
// Aggregate-only. A separate read credential cannot trigger cron or access device records.
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const secret=process.env.ALERTS_REPORT_TOKEN;
  const actual=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+secret);
  if(!watch.ready()||!secret||req.method!=='GET'||actual.length!==expected.length||!timingSafeEqual(actual,expected))
    return res.status(401).json({ok:false});
  const now=Date.now(),today=day(now);
  const {from=shift(today,-29),to=today}=req.query;
  if(!validDay(from)||!validDay(to)||from>to||to>today)return res.status(400).json({ok:false});
  try{
    const {state}=await watch.read();
    return res.status(200).json(report(state,from,to,now));
  }catch{return res.status(503).json({ok:false})}
};
