'use strict';
// Local image origin lets the browser read the frame border without sending
// visitor cookies to a third party. Only configured MDOT feeds are allowed.
const {cams}=require('./_region.json');
const feeds=new Map(cams.filter(c=>c.level).map(c=>[c.level,c.url]));
module.exports=async function camera(req,res){
  const url=feeds.get(req.query.id);
  if(!url)return res.status(404).end();
  if(req.method!=='GET'&&req.method!=='HEAD')return res.status(405).end();
  try{
    const frame=await fetch(url,{signal:AbortSignal.timeout(6000),redirect:'error'});
    if(!frame.ok||!/^image\/jpeg\b/i.test(frame.headers.get('content-type')))throw Error('No image');
    const jpg=Buffer.from(await frame.arrayBuffer());
    if(jpg.length<4||jpg.length>1024*1024||jpg.readUInt16BE(0)!==0xffd8)throw Error('Invalid image');
    res.setHeader('Content-Type','image/jpeg');
    res.setHeader('Cache-Control','public, max-age=15, must-revalidate');
    res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=25');
    return res.status(200).send(jpg);
  }catch{
    res.setHeader('Cache-Control','no-store');
    return res.status(502).end();
  }
};
