// Bounded NWS relay for browsers unable to reach api.weather.gov directly.
module.exports = async function(req,res) {
  const key = req.query.key;
  const stations = ['KTVC','KPLN','KGLR','KAPN','KCAD','KCVX','KHTL','KMBL'];
  let path;
  if (stations.includes(key)) path = '/stations/'+key+'/observations/latest';
  else if (key==='MI') path='/alerts/active?area=MI';
  else if (key==='GL') path='/alerts/active?region=GL';
  else if (typeof key==='string' && /^4[3-6]\.\d{1,5},-8[2-7]\.\d{1,5}$/.test(key))
    path='/alerts/active?point='+key;
  else return res.status(400).json({error:'Unsupported location'});
  try {
    const reply=await fetch('https://api.weather.gov'+path,{signal:AbortSignal.timeout(5500),
      headers:{'User-Agent':'UpNorthDashboard (https://upnorthdashboard.com)','Accept':'application/geo+json'}});
    if(!reply.ok) throw Error();
    const data=await reply.json();
    if(stations.includes(key)?!data.properties?.timestamp:!Array.isArray(data.features)) throw Error();
    res.setHeader('Cache-Control','public, max-age=30, s-maxage=120');
    res.status(200).json(data);
  } catch {res.status(503).json({error:'Weather service unavailable'});}
};
