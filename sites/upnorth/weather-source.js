// An empty, successful alert list is different from a failed request.
window.upWeather = async function(key) {
  const station = /^K[A-Z]{3}$/.test(key);
  const path = station ? 'stations/'+key+'/observations/latest' :
    'alerts/active?'+(key==='MI'?'area=MI':key==='GL'?'region=GL':'point='+key);
  for (const url of ['https://api.weather.gov/'+path, '/api/nws?key='+encodeURIComponent(key)]) {
    try {
      const response=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{Accept:'application/geo+json, application/json'}});
      if(!response.ok) continue;
      const data=await response.json();
      if(!station) {
        if(Array.isArray(data.features) && data.features.every(f=>f?.properties?.event)) return data;
        continue;
      }
      const p=data.properties, age=Date.now()-Date.parse(p?.timestamp);
      if(age>=-600000 && age<10800000 && Number.isFinite(p.temperature?.value)) return p;
    } catch {}
  }
  throw new Error('Current NWS data unavailable');
};
