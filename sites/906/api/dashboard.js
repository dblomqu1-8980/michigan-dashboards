'use strict';
const {region:r,load}=require('./_feeds');
const {render,feeds,slug,titles}=require('./_pages');
module.exports=async function dashboard(req,res){
  const {view='today',town,county}=req.query;
  const key=typeof town==='string'&&Object.hasOwn(r.towns,town)?town:r.defaultTown;
  const c=r.countyPoints.find(p=>r.pilot?.includes(p.name)&&slug(p.name)===county);
  if(typeof view!=='string'||(!Object.hasOwn(titles,view)&&view!=='health'&&!(view==='county'&&c)))return res.status(404).send('Page not found');
  const d=await load(view,r.towns[key]);
  res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage='+('bridge' in d&&!d.bridge?15:60));
  if(view==='health')return res.status(200).json({checked:new Date().toISOString(),site:r.domain,feeds:feeds(d,r.towns[key])});
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.status(200).send(render(view,key,d,view==='county'?c:null));
};
