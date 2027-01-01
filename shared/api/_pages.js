'use strict';
const {region:r,ET,HOUR,calendar,distance,roadRisk}=require('./_feeds');
const sunTimes=require('../sun');
const MBA='https://www.mackinacbridge.org/fares-traffic/conditions/';
const FAQ='https://www.mackinacbridge.org/fares-traffic/frequently-asked-questions/';
const MDOT='https://mdotjboss.state.mi.us/MiDrive/map';
const SWPC='https://www.swpc.noaa.gov/products/aurora-viewline-tonight-and-tomorrow-night-experimental';
const radar=t=>'https://radar.weather.gov/station/'+t.radar;
const nws=t=>`https://forecast.weather.gov/MapClick.php?lat=${t.lat}&lon=${t.lon}`;
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const a=(url,label,cls='')=>`<a href="${e(url)}" class="${cls}">${e(label)}</a>`;
const stamp=(date,zone=ET)=>date?new Date(date).toLocaleString('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'';
const clock=(date,zone=ET)=>new Date(date).toLocaleTimeString('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const card=(title,body,id='')=>`<section class="card"${id?' id="'+id+'"':''}><h2>${e(title)}</h2>${body}</section>`;
const group=links=>`<div class="links">${links.map(([label,url])=>a(url,label)).join('')}</div>`;
const navItems=[['Today','/','today'],['Roads','/roads.html','roads'],['Cameras','/cameras.html','cameras'],['Outdoors','/outdoors.html','outdoors'],['Plan','/plan.html','plan']];
const paths={
 today:'M4 10 12 3l8 7v11h-6v-7h-4v7H4Z',
 roads:'M7 3 3 21M17 3l4 18M12 3v3m0 4v4m0 4v3',
 cameras:'M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12H2V7a1 1 0 0 1 1-1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
 outdoors:'M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4',
 plan:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
 bridge:'M2 16h20M6 20V4m12 16V4M2 13q4-2 4-8 6 13 12 0 0 6 4 8M10 11v5m4-5v5',
 alerts:'M4 17h16l-2-4V9A6 6 0 0 0 6 9v4ZM10 20q2 3 4 0M12 2V1',
 weather:'M7 19a4 4 0 0 1 0-8 6 6 0 0 1 12 1 3.5 3.5 0 0 1 0 7ZM3 7H1M5 4 4 3M9 3V1',
 pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 repeat:'M20 10a8 8 0 1 0-1 6M20 4v6h-6',arrow:'m9 5 7 7-7 7',snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l3-2-1-4m12 14-1-4 3-2M4 13l3 2-1 4M18 5l-1 4 3 2'
};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const brand=`<a class="identity" href="/"><svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="var(--accent)"/><path d="M12 25V10m16 15V10M5 23h30M5 21q6-2 7-10 8 14 16 0 1 8 7 10M7 29q3-2 6 0t6 0t6 0t7 0" stroke="var(--on-accent)" stroke-linecap="round" fill="none" stroke-width="2"/></svg>${r.up?'906':'Up North'}<span>Dashboard</span></a>`;
function header(view,key){
  const links=navItems.map(([label,href,id])=>`<a href="${href}"${id===view?' aria-current="page"':''}>${icon(id)}${label}</a>`).join('');
  return `<a class="skip" href="#main">Skip to content</a><header class="topbar"><div>${brand}<nav aria-label="Main">${links}</nav>
    <form method="get" class="town"><label>${icon('pin')}<select name="town" aria-label="Choose your town">${Object.entries(r.towns).map(([k,v])=>`<option value="${k}" data-county="${e(v.county)}" data-lat="${v.lat}" data-lon="${v.lon}" ${key===k?'selected':''}>${e(v.name)}</option>`).join('')}</select></label><noscript><button>Show</button></noscript></form></div></header>`;
}
const signup=a('/plan.html#power','Power outages')+a('/aurora.html#alerts','Aurora emails')+a('/bridge.html#alerts','Bridge texts')+a('https://www.weather.gov/subscribe/','Storm alerts');
const join=`<div class="notify"><strong>Get alerts</strong>${signup}</div>`;
const footer=`<footer>${a('/sources.html','Data & feed status')}${a('/plan.html#widgets','Widgets for your site')}${a('/privacy.html','Privacy & disclosure')}${a(r.up?'https://upnorthdashboard.com/':'https://906dashboard.com/',r.up?'Up North Dashboard →':'906 Dashboard →')}</footer>`;
const titles={
 today:r.up?'UP Roads, Mackinac Bridge & Weather | 906 Dashboard':'Northern Michigan Roads, Bridge & Weather | Up North',
 bridge:'Mackinac Bridge Status, Wind, Cameras & Closure Alerts',
 roads:r.up?'Upper Peninsula Road Conditions & Closures':'Northern Michigan Road Conditions & Closures',
 boats:r.up?'Great Lakes Levels, Soo Locks & Marquette Ore Dock':'Northern Michigan Lake Levels, Beaches & Ferries',
 weather:r.up?'UP Weather, Alerts, Snowfall & Radar':'Northern Michigan Weather, Alerts, Snowfall & Radar',
 cameras:r.up?'UP Road Cameras & Mackinac Bridge Views':'Northern Michigan Road Cameras & Mackinac Bridge Views',
 plan:r.up?'Plan an Upper Peninsula Trip | 906 Dashboard':'Plan a Northern Michigan Trip | Up North Dashboard',
 outdoors:r.up?'Upper Peninsula Outdoor Guides & Trail Notices':'Northern Michigan Outdoor Guides & Trail Notices',
 sources:'Data Sources & Feed Status | '+r.name
};
function sortedCams(t){
  return r.cams.concat(r.bridge).map(c=>({...c,miles:distance(t,c)})).sort((a,b)=>a.miles-b.miles);
}
function cameras(list,compact=false){
  const shots=list.map(c=>{
    const title=e(c.label+' · '+c.sub);
    const src=c.level?'/api/tc-camera?id='+encodeURIComponent(c.level):c.url;
    return `<a href="${e(c.url)}" data-camera="${title}"><div class="film"><img loading="lazy" ${c.level?'data-level ':''}src="${e(src)}" alt="${title}"><span hidden>Try source →</span></div><b>${e(c.label)}</b>${compact?'':'<small>'+e(c.sub)+'</small>'}</a>`;
  });
  return `<div class="shots${compact?' compact':''}">${shots.join('')}</div>`;
}
function radarMap(t){
  return `<a class="radar" href="${radar(t)}"><img src="https://radar.weather.gov/ridge/standard/${t.radar}_0.gif" alt="NWS precipitation radar for ${e(t.name)}"><b>${t.radar} · Open radar loop →</b></a>`;
}
function cameraPage(t){
  return `<p>Sorted by approximate distance from ${e(t.name)}. Tap a view to enlarge it. Images reload every minute while visible. Check the timestamp on each image.</p>
    <label class="search">Filter by road or town <input type="search" id="cam-filter" placeholder="I-75, bridge, US-31…"></label><p id="cam-count" role="status">${r.cams.length+r.bridge.length} cameras</p>${cameras(sortedCams(t))}${group([['MDOT Mi Drive',MDOT],['Bridge Authority',MBA]])}`;
}
function bridgeLine(b){
  if(!b)return 'Check the Bridge Authority';
  return b.level==='clear'?'Open · No restrictions reported':b.mba_status;
}
function roadState(d,t){
  const o=d.observation,road=d.roads;
  if(!road)return {label:'Check Mi Drive',level:'check',explain:'MDOT updates unavailable'};
  // Keep distant work zones in the regional list without suppressing local conditions.
  const near=j=>j.county===t.county||distance(t,j)<=30;
  const priority=j=>Number(j.blocked||j.group==='Incident')*4+Number(near(j))*2+Number(j.blocked);
  const jobs=road.items.slice().sort((a,b)=>priority(b)-priority(a)||distance(t,a)-distance(t,b));
  const item=jobs.find(x=>x.blocked||x.group==='Incident');
  const risk=roadRisk(o);
  const label=item?item.route+(item.blocked?' closure':' incident')+(item.county?' · '+item.county+' Co.':''):
    risk&&risk!=='Lower weather risk'?risk+' near '+t.name:
    jobs.length?jobs[0].route+' road work · '+jobs[0].county+' Co.':'No MDOT incidents listed';
  return {label,local:item&&near(item),blocked:item?.blocked,level:item||risk&&risk!=='Lower weather risk'?'caution':'',
    explain:jobs.length?jobs.length+' MDOT notice'+(jobs.length===1?'':'s'):'MDOT Mi Drive',jobs};
}
function tomorrow(f,t){
  const day=new Date(calendar(Date.now(),t.zone)+'T12:00Z');
  day.setUTCDate(day.getUTCDate()+1);
  const periods=f?.periods.filter(p=>calendar(p.startTime,t.zone)===day.toISOString().slice(0,10));
  const hi=periods?.find(p=>p.isDaytime),lo=periods?.find(p=>!p.isDaytime);
  return hi?`Tomorrow ${hi.temperature}°${lo?' / '+lo.temperature+'°':''} · ${hi.shortForecast}`:'';
}
function headline(d,t){
  const b=d.bridge,alert=d.alerts?.items[0],road=roadState(d,t);
  if(b&&b.level!=='clear')return 'Mackinac Bridge · '+b.mba_status;
  if(alert?.severe)return alert.event+(alert.local?' for '+t.county+' County':' in the region');
  if(road.local&&road.blocked)return 'Plan around the '+road.label.replace(' · ',' in ').replace(' Co.',' County')+'.';
  if(road.local)return road.label;
  const risk=roadRisk(d.observation);
  if(risk&&risk!=='Lower weather risk')return risk+' near '+t.name+'.';
  if(!b)return 'Confirm bridge conditions before crossing.';
  if(!d.alerts||!d.roads)return 'Check missing travel reports before leaving.';
  if(alert)return alert.event+(alert.local?' for '+t.county+' County':' in the region');
  if(!d.observation)return 'Bridge open. Check the local forecast.';
  return d.observation.desc?d.observation.desc.charAt(0)+d.observation.desc.slice(1).toLowerCase()+' in '+t.name+'. Bridge open.':'Bridge open. No regional alerts listed.';
}
function row(id,title,info,detail,url,level=''){
  return `<a class="status-row ${level}" href="${url}">${icon(id)}<strong>${e(title)}</strong><span>${e(info)}<small>${e(detail)}</small></span>${icon('arrow')}</a>`;
}
function season(d,t){
  const m=+calendar().slice(5,7);
  const snow=d.snow?.items.find(x=>x.miles<=35);
  const night=d.forecast?.periods.find(p=>!p.isDaytime);
  if(d.kp>=(r.up?5:6)&&night&&!/overcast|mostly cloudy|fog|rain|snow|thunderstorm|^cloudy/i.test(night.shortForecast))return `<section class="season aurora"><b>Tonight’s northern lights</b><p>NOAA forecasts Kp ${d.kp.toFixed(1)}. Check cloud cover before heading out.</p>${a('/aurora.html','Viewing windows & sky cover →')}</section>`;
  const areas=r.skiAreas.map(c=>({...c,miles:distance(t,c)})).filter(c=>c.miles<=80).sort((a,b)=>a.miles-b.miles).map(c=>c.id);
  if(m===12||m<=3)return `<section class="season"><b>${icon('snow')} Winter near ${e(t.name)}</b><p id="winter-line" data-areas="${areas.join(',')}">${snow?e(snow.place+' · '+(snow.amount==='T'?'Trace':snow.amount+'″')+' reported '+stamp(snow.at,t.zone)):'Check today’s resort reports and trail restrictions.'}</p>${group([['Skiing','/ski.html'],['Snowmobiling','/snowmobiling.html'],['New snow','/weather.html#snow']])}</section>`;
  const [title,url]=m===11?['Check hunting hours by county','/hunting.html']:m===9||m===10?['Find fall color and cider stops','/fall.html']:m>=5?['Lake conditions and shore reports','/boats.html']:r.up?['Explore waterfalls and access guides','/waterfalls.html']:['Plan a spring trip','/outdoors.html'];
  return `<section class="season">${a(url,title+' →')}</section>`;
}
function guides(){
  const m=+calendar().slice(5,7);
  const winter=m===12||m<=3;
  const links=winter?[['Ski reports','/ski.html'],['Snowmobile trails','/snowmobiling.html']]:
    [[m===9||m===10?'Fall colors':'Boats & lakes',m===9||m===10?'/fall.html':'/boats.html'],['Outdoor guides','/outdoors.html']];
  return group([...links,['Hunting hours','/hunting.html'],['Northern lights','/aurora.html']]);
}
function stationLabel(code){
  const location={KMCD:'Mackinac Island',KLDM:'Ludington',KPLN:'Pellston',KSAW:'Sawyer',KCMX:'Houghton County Airport'}[code];
  return location?location+' ('+code+')':code;
}
// The same observation drives the quick update, weather row and character.
// Snow showers take precedence over the generic "showers" report.
function buddyLook(o,t){
  const moose=r.up;
  const cold=moose?'It is cold outside, eh?':'I’ve got my own down jacket!';
  if(!o)return {outfit:'wind',scene:'unknown',lines:['Ope! Waiting on the weather.',moose?'Antlers out. Ears up!':'I’ll keep watch, eh?']};
  const desc=o.desc||'';
  if(/snow|sleet|blizzard|flurr|ice pellets/i.test(desc))return {outfit:'winter',scene:'snow',
    lines:[moose?'Ope! Here come the flakes!':'Snow on my beak again!',o.temp<=45?cold:'Snow in this weather, eh?',moose?'Snow up to my antlers yet?':'Webbed feet. Built-in snowshoes!']};
  if(/rain|drizzle|shower|thunder/i.test(desc))return {outfit:'rain',scene:'rain',
    lines:[moose?'Got your umbrella, eh?':'Even I need an umbrella!',moose?'Try fitting antlers under this!':'Water off a goose’s back!','Save a dry seat for me.']};
  const chilly=o.temp<=45;
  if(o.wind>=18||o.gust>=25||/windy|breezy|gust/i.test(desc))return {outfit:chilly?'winter':'wind',scene:'wind',
    lines:['Hold onto your hat, eh?',chilly?cold:'There goes my scarf!',moose?'Even my antlers are whistling!':'I’m flying in place!']};
  const now=Date.now();
  const {sunrise,sunset}=sunTimes(new Date(calendar(now,t.zone)+'T12:00Z'),t.lat,t.lon);
  const scene=/cloud|overcast|fog|haze|mist/i.test(desc)?'cloud':!/clear|fair|sunn/i.test(desc)?'calm':now>=sunrise&&now<sunset?'sun':'moon';
  if(chilly)return {outfit:'winter',scene,lines:[cold,moose?'My antlers need mittens!':'Brrr! Where’s my other sock?',moose?'Hot pasty, anyone?':'Time for hot cocoa, eh?']};
  if(o.temp<=62)return {outfit:'wind',scene,lines:['Flannel weather, eh?',moose?'Plaid goes with antlers.':'Even my feathers need layers!',moose?'Where’s my thermos?':'I packed an extra scarf!']};
  return {outfit:'summer',scene,lines:[moose?'A fine time to be a Yooper!':'Life is good Up North!',moose?'How do you like my shades?':'Fancy feathers, eh?',moose?'Who’s up for ice cream?':'I call dibs on the lake!']};
}
function weatherBuddy(o,t){
  const {outfit,scene,lines}=buddyLook(o,t);
  const animal=r.up?'moose':'goose';
  const clothes={rain:'in a raincoat with an umbrella',winter:'in a winter coat and hat',wind:'in flannel and a scarf',summer:'in sunglasses'};
  const action='Tap the '+animal+' for another saying';
  const quotes=lines.map((line,i)=>`<span aria-hidden="${i!==0}">“${e(line)}”</span>`).join('');
  return `<button class="buddy" type="button" disabled aria-label="${action}" aria-describedby="buddy-line buddy-look" title="${action}">
    <span class="speech"><span id="buddy-line" aria-live="polite" aria-atomic="true">${quotes}</span>${icon('repeat')}</span>
    <span class="scene ${scene}"><img id="buddy-look" alt="${r.up?'Moose':'Goose'} ${clothes[outfit]}" src="/${r.up?'yooper-buddy/moose':'goose-buddy/goose'}-${outfit}.webp"></span>
  </button>`;
}
function today(d,t){
  const b=d.bridge,o=d.observation,items=d.alerts?.items,road=roadState(d,t);
  const stampNow=stamp(Date.now(),t.zone);
  const focus=sortedCams(t).filter(c=>!c.url.includes('mackinacbridge.org')).slice(0,2).concat(r.bridge[2]);
  const label=items?.length?items[0].event+(items.length>1?' + '+(items.length-1)+' more':''):items?'No active regional alerts':'Check NWS alerts';
  const observed=o?o.temp+'°F'+(o.desc?' · '+o.desc:''):'Observation unavailable';
  const wx=tomorrow(d.forecast,t);
  const snap={day:calendar(Date.now(),t.zone),bridge:b?.mba_status||null,alerts:items?.map(x=>x.event+' · '+(x.area||'Regional alert')),roads:road.jobs?.map(x=>x.route+' · '+(x.county||'')+' '+(x.blocked?'closure':x.group)+' · '+x.description.slice(0,110))};
  return `<div class="overview"><div class="left">
  <section class="brief"><div><span class="eyebrow">Today in ${e(t.name)}</span><h1>${e(headline(d,t))}</h1><small>Checked ${stampNow}</small></div>${weatherBuddy(o,t)}</section>
  <section id="conditions" class="rows" aria-label="Travel conditions">
  ${row('bridge','Bridge',bridgeLine(b),b?'Mackinac · '+clock(b.at):'Status unconfirmed','/bridge.html',b?.level||'check')}
  ${row('roads','Roads',road.label,road.explain+(d.roads?' · '+clock(d.roads.at):''),'/roads.html',road.level)}
  ${row('alerts','Alerts',label,items?.length?String(items[0].area||items[0].headline||"Regional warning").slice(0,80):d.alerts?'NWS · '+clock(d.alerts.at):'Feed unavailable','/weather.html#alerts',!items?'check':items[0]?.severe?'danger':items.length?'caution':'')}
  ${row('weather','Weather',observed,(o?stationLabel(o.station)+' · '+clock(o.at,t.zone)+(wx?' · ':''):'')+wx,'/weather.html',o?'':'check')}
  </section>
  <div id="changes" data-snapshot="${e(JSON.stringify(snap))}" hidden></div>${season(d,t)}
  </div><aside class="right"><div class="media"><h2>Road cameras ${a('/cameras.html','All '+(r.cams.length+r.bridge.length)+' →')}</h2>${cameras(focus,true)}</div>
  <div class="media"><h2>Weather radar ${a('/weather.html','Full forecast →')}</h2>${radarMap(t)}</div></aside></div>
  ${r.up?`<section class="season" id="worth-getting-up" style="margin-top:18px;background:#081f37 url('/superior.svg') right center / auto 100% no-repeat;color:white;overflow:hidden;padding:0">
    <div style="padding:20px;background:linear-gradient(90deg,#081f37 10%,#081f37ed 45%,#081f3766 100%)">
      <h2><a style="color:#fff" href="/worth-getting-up.html">Worth Getting Up? →</a></h2>
      <p style="color:#f0f8ff">${Number.isFinite(d.kp)?'Overnight peak Kp '+d.kp.toFixed(1)+' · ':''}Factor in your drive, cloud cover and time to set up.</p>
      <div class="links"><a style="color:#9af3dc" href="/worth-getting-up.html">Northern lights</a><a style="color:#9af3dc" href="/worth-getting-up.html#freighters">Track freighters</a><a style="color:#9af3dc" href="/worth-getting-up.html#notifications">Viewing alerts</a></div>
    </div></section>`:''}
  ${join}
  <section class="shortcuts" id="trip-planning"><h2>Plan a trip</h2>${guides()}</section>`;
}

function bridgePage(d){
  const b=d.bridge,w=d.wind;
  return `<section class="card emphasis ${b?.level||'check'}"><span class="eyebrow">Mackinac Bridge Authority</span>
    <h2>${e(bridgeLine(b))}</h2><p>${b?e(b.mba_status+' · '+stamp(b.at)):'Crossing status unavailable. Check directly before traveling.'}</p>${a(MBA,'Read the current Authority notice →')}</section>
    <div class="pair">${card('Wind at the Straits',`<p>${w?`<strong>${Math.round(w.value)} mph ${e(w.dir)}</strong>${Number.isFinite(w.gust)?' · Gusts '+Math.round(w.gust)+' mph':''}<small>NOAA Mackinaw City · ${stamp(w.at)}</small>`:'No recent reading.'}</p><p>This gauge is on shore. The Authority measures conditions on the bridge and sets restrictions.</p>${a('https://tidesandcurrents.noaa.gov/stationhome.html?id=9075080','NOAA station 9075080 →')}`)}
    ${card('Get closure texts',`<p>Text <strong>MacBridge</strong> to <strong>67283</strong> to subscribe through Mackinac County 911. Your carrier’s messaging fees may apply.</p>${a('https://www.mackinacbridge.org/ufaqs/where-can-i-get-current-conditions-at-the-mackinac-bridge/','Official signup instructions →')}`,'alerts')}</div>
    ${card('Crossing with a trailer',`<p>Campers and many trucks and trailers count as high-profile vehicles. Follow the posted signs and current instructions, even if restrictions begin below these typical sustained wind speeds.</p>
      <dl><dt>Advisory · 20–35 mph</dt><dd>High-profile vehicles should slow to 20 mph or less.</dd>
      <dt>Escort · 35–50 mph</dt><dd>High-profile vehicles must wait for an escort.</dd>
      <dt>Partial closure · 50–65 mph</dt><dd>High-profile vehicles cannot cross. Eligible passenger vehicles without trailers may cross at up to 20 mph.</dd>
      <dt>Full closure · 65 mph and up</dt><dd>All traffic stops.</dd></dl>
      ${group([['Authority rules & vehicle definitions',FAQ],['Blomblog · Does the bridge close in high winds?','https://blomblog.com/stories/does-the-mackinac-bridge-close-in-high-winds/']])}`)}
    ${card('Views from both shores','<p>Check each image’s timestamp. Camera views cannot confirm an opening.</p>'+cameras(r.bridge))}`;
}
function roadsPage(d,t){
  const rd=roadState(d,t);
  const jobs=rd.jobs?.map(j=>`<article class="reading"><b>${e(j.route)} · ${e(j.county||r.name)} · ${j.blocked?'Closure':j.group}</b><p>${e(j.description)}</p><small>${e([j.startDate,j.endDate].filter(Boolean).join(' – '))}</small></article>`).join('');
  const risks=r.roads.map(route=>{
    const obs=route.stations.map(key=>d.stations?.find(o=>o?.station===key)).filter(Boolean);
    const flags=obs.map(roadRisk);
    const level=flags.includes('Difficult weather')?'Difficult weather':flags.includes('Use caution')?'Use caution':obs.length!==route.stations.length?'Incomplete weather data':'Lower weather risk';
    const closest=sortedCams(t).find(c=>c.label.includes(route.route.replace(/-[EWS]$/,'')));
    return `<details><summary>${e(route.name)} <span>${level}</span></summary>${obs.map(o=>`<p>${o.station} · ${o.temp}°F ${e(o.desc)}${o.wind==null?'':' · Wind '+o.wind+' mph'}${o.visibility==null?'':' · Visibility '+o.visibility.toFixed(1)+' mi'} <small>${stamp(o.at)}</small></p>`).join('')}${closest?a(closest.url,closest.label+' camera →'):a(MDOT,'Check Mi Drive →')}</details>`;
  }).join('');
  return `<p>${a('/bridge.html','Mackinac Bridge · '+bridgeLine(d.bridge))}</p>${card('Incidents and road work',`<p>${d.roads?'MDOT · '+stamp(d.roads.at):'No current MDOT report. Check the state map.'}</p>${jobs||(d.roads?'<p>No incidents or road work listed for this region.</p>':'')}${a(MDOT,'Open the Mi Drive map →')}`)}
    ${card('Cameras near '+t.name,cameras(sortedCams(t).slice(0,3),true)+a('/cameras.html','See all cameras →'))}
    ${card('Weather along your route','<p>Based on nearby station reports. Pavement can be icy even when weather risk is lower. Use Mi Drive for road surface reports.</p>'+risks)}`;
}
function weatherPage(d,t){
  const f=d.forecast,o=d.observation;
  const alerts=d.alerts?.items.map(p=>`<details class="${p.severe?'danger':'caution'}" ${p.severe?'open':''}><summary>${e(p.event)} · ${e(p.area)}</summary><p>${e(p.headline)}</p><p>${e(p.instruction)}</p><small>Expires ${stamp(p.expires,t.zone)}</small></details>`).join('');
  const rows=f?.periods.map(p=>`<details><summary>${e(p.name)} · ${p.temperature}°F <span>${e(p.shortForecast)}</span></summary><p>${e(p.detailedForecast)}</p></details>`).join('');
  return `${card('Regional weather alerts',`<p>${d.alerts?'NWS · '+stamp(d.alerts.at,t.zone):'Alerts unavailable. Check the NWS directly.'}</p>${alerts||(d.alerts?'<p>No active regional alerts listed.</p>':'')}${group([['Local NWS forecast and warnings',nws(t)],['Storm alert services','https://www.weather.gov/subscribe/'],['Utility outage maps','/plan.html#power']])}`,'alerts')}
  <div class="pair">${card(t.name+' weather',`<p>${o?`<strong>${o.temp}°F · ${e(o.desc||'Station observation')}</strong>${o.wind==null?'':' · Wind '+o.wind+' mph'}<small>Observation from ${stationLabel(o.station)} · ${stamp(o.at,t.zone)}</small>`:'Weather station unavailable.'}</p>${radarMap(t)}`)}
  ${card('Next few days',`<small>${f?'NWS forecast · '+stamp(f.at,t.zone):'Forecast unavailable'}</small>${rows||''}${a(nws(t),'Full NWS forecast →')}`)}</div>
  ${'snow' in d?card('New snow by town',`<p>${d.snow?'NWS reports received in the last 24 hours · '+stamp(d.snow.at,t.zone):'Snow reports unavailable.'} Each spotter may measure a different interval. An absent report does not mean zero snow.</p>
   ${d.snow?.items.map(p=>`<div class="reading"><b>${e(p.place)} · ${p.amount==='T'?'Trace':e(p.amount)+'″'}</b><small>${stamp(p.at,t.zone)}</small></div>`).join('')||(d.snow?'<p>No recent local reports in this feed.</p>':'')}
   ${group([['NWS snowfall map','https://www.weather.gov/source/crh/snowmap.html?sid='+t.grid.slice(0,3).toLowerCase()],['Ski reports','/ski.html'],['Snowmobile trails','/snowmobiling.html']])}`,'snow'):''}`;
}
function boatsPage(d){
  const m=d.marine;
  const lakes=m?.lakes.map(c=>{
    const temp=c.water||(Number.isFinite(c.buoy?.water_temp_f)?{value:c.buoy.water_temp_f,at:c.buoy.time}:null);
    const level=c.level, wave=c.buoy;
    return `<div class="reading"><b>${e(c.name)}</b>
      ${level?`<p>Water level ${level.value.toFixed(2)} ft · ${stamp(level.at)}</p>`:''}
      ${temp?`<p>Water ${temp.value.toFixed(1)}°F · ${stamp(temp.at)}</p>`:''}
      ${Number.isFinite(wave?.wave_height_ft)?`<p>Waves ${wave.wave_height_ft.toFixed(1)} ft · ${stamp(wave.time)}</p>`:''}
      ${a('https://tidesandcurrents.noaa.gov/stationhome.html?id='+c.coops,'NOAA gauge '+c.coops+' →')}</div>`;
  }).join('');
  const map=(name,loc,id,links,tip)=>card(name,`<p>${e(tip)}</p>${group(links)}
    <details><summary>Show the MarineTraffic map</summary>
    <p>Check the time of each vessel’s last position. If the map is blocked, use the links above.</p>
    <iframe title="${name} vessel map" loading="lazy" src="https://www.marinetraffic.com/en/ais/embed/${loc}/maptype:4/shownames:true/mmsi:0/imo:0/vtypes:/showmenu:false/remember:false"></iframe></details>`,id);
  return card('Great Lakes water levels',`<p>NOAA shore gauges · Elevation above IGLD 1985. Readings older than three hours are withheld.</p>${lakes||'Check NOAA for the latest readings.'}${a('https://www.weather.gov/greatlakes/','Great Lakes marine forecasts & warnings →')}`,'water')+
    (m?.beaches.length?card('Shore and offshore temperatures',m.beaches.map(c=>`<p>${e(c.name)} · ${c.water.value.toFixed(1)}°F <small>${e(c.sub)} · ${stamp(c.water.at)}</small></p>`).join(''),'beaches'):'')+
    (r.up?map('Soo Locks','zoom:13/centery:46.5008/centerx:-84.3542','locks',[
      ['Track approaches & photo windows','/worth-getting-up.html?town=sault#freighters'],['Lock passages','https://ais.boatnerd.com/passage/port/soo-locks'],['River cameras','https://famoussoolocks.com/live-webcams/'],
      ['Blomblog · Winter closure guide','https://blomblog.com/stories/when-do-the-soo-locks-close-for-winter/']],
      'Compare recent passages with the St. Marys River cameras to see which freighters are approaching the locks.')+
    map('Marquette Ore Dock','zoom:12/centery:46.579/centerx:-87.38','oredock',[
      ['Track arrivals & photo windows','/worth-getting-up.html?town=marquette#freighters'],['Great Lakes vessel map','https://ais.boatnerd.com/'],['Harbor cameras','https://wzmq19.com/weather/cameras/'],
      ['Where to see the docks','https://www.travelmarquette.com/things-to-do/arts-culture/ore-docks/']],
      'Look for working freighters at the Upper Harbor dock by Presque Isle. The downtown waterfront camera shows the historic Lower Harbor dock.'):
    card('Ferry schedules','<p>Confirm sailings with the operator. Service can change with weather and ice.</p>'+r.ferries.map(f=>`<p>${a(f.url,f.name+' →')}<small>${f.route}</small></p>`).join(''),'ferries'));
}
function planPage(){
  const outage=r.up?[['UPPCO','https://www.uppco.com/outage-center/'],['Marquette BLP','https://outage.mblp.org/'],['Cloverland','https://www.cloverland.com/outages-safety/outage-center/'],['Alger Delta','https://www.algerdelta.com/outage-map/'],['We Energies','https://www.we-energies.com/outagemapext/']]:
    [['Consumers Energy','https://www.consumersenergy.com/Outagemap'],['Great Lakes Energy','https://www.gtlakes.com/power-outages/'],['Traverse City Light & Power','https://outages.tclp.org/'],['Cherryland','https://secure.cecelec.com/maps/external/OutageWebMap/'],['Alpena Power','https://weboutageviewer.alpenapower.com/'],['Presque Isle','https://pieg.com/outage-center/']];
  const guide=r.up?'how-to-plan-a-winter-weekend-in-michigans-upper-peninsula':'can-you-visit-sleeping-bear-dunes-in-winter';
  return card('Before you go',group([['Bridge & trailer rules','/bridge.html'],['Roads & cameras','/roads.html'],['Forecast & radar','/weather.html'],['Boats & lakes','/boats.html']])+join)+
    card('Power outage maps',group(outage.concat([['More Michigan utilities','https://www.michigan.gov/mpsc/consumer/be-informed/preparing-for-and-responding-to-power-outages']])),'power')+
    card('Regional guides',group([[r.up?'Winter weekends in the U.P.':'Sleeping Bear Dunes in winter','https://blomblog.com/stories/'+guide+'/'],['Mackinac Bridge high winds','https://blomblog.com/stories/does-the-mackinac-bridge-close-in-high-winds/'],['All Blomblog guides','https://blomblog.com/stories/']])+'<p><a rel="sponsored noopener" href="https://vrbo.com/affiliates/vrbo-home.CMuA2K2">Find a stay on Vrbo →</a> · Affiliate link. We may earn a commission.</p>')+
    card('Suggest a local event',`<p>Chambers, venues and organizers can submit an event for review. Include a public listing and date so we can verify it.</p>
     <form id="event-form" class="suggest"><label>Event name<input required name="event" maxlength="100"></label><label>Event date<input required type="date" name="when" min="${calendar()}"></label><label>Town and venue<input required name="venue" maxlength="120"></label><label>Public event link<input required type="url" name="url" pattern="https?://.+" maxlength="450"></label><button>Prepare email for review</button><small>Opens your email app. You choose whether to send.</small></form><p>${a('mailto:dblomqu1@gmail.com?subject=Local%20event','Or email an event directly')}</p>`,'events')+
    card('Widgets for your website',`<p>Give guests local conditions before they head out. Try the weather, aurora, hunting and ski widgets for lodges, outfitters and visitor centers.</p>${group([['Try the widget demos','https://widgets.906dashboard.com/demo.html'],['Ask about a widget','mailto:dblomqu1@gmail.com?subject='+encodeURIComponent(r.name+' widget inquiry')]])}`,'widgets');
}
function outdoorsPage(){
  const links=[['Ski areas & Nordic trails','/ski.html'],['Snowmobile conditions','/snowmobiling.html'],['Hunting hours & rules','/hunting.html'],['Northern lights','/aurora.html'],['Fall color & cider','/fall.html'],['Boats & lakes','/boats.html']];
  if(r.up)links.push(['Worth Getting Up?','/worth-getting-up.html'],['Waterfalls','/waterfalls.html'],['Mountain biking','/trails.html']);
  return card('Choose an activity',group(links))+
    card('County hunting hours',group(r.pilot.map(name=>[name+' County','/hunting/'+slug(name)+'.html'])))+
    card('Trail closures and reroutes',`<p id="trails-badge">Checking DNR notices…</p><div id="trails-body">${a('https://www.michigan.gov/dnr/about/newsroom/closures','Check DNR closures →')}</div>`,'trails')+
    card('Bring conditions to your visitors',group([['See the widgets','https://widgets.906dashboard.com/demo.html'],['Inquire about widgets','/plan.html#widgets'],['Suggest an event','/plan.html#events']]));
}


function feeds(d,t){
  const out=[
    ['Bridge Authority',MBA,d.bridge,'Confirm directly before crossing.'],
    ['MDOT road notices',MDOT,d.roads,'Use the state map.'],
    ['NWS regional alerts',nws(t),d.alerts,'Check local NWS warnings.'],
    ['NWS observations · '+stationLabel(t.station),nws(t),d.observation,'No old measurements are carried forward.'],
    ['NWS forecast',nws(t),d.forecast,'Open the town forecast.'],
    ['Straits wind','https://tidesandcurrents.noaa.gov/stationhome.html?id=9075080',d.wind,'Use the bridge notice for restrictions.'],
    ['NOAA aurora forecast',SWPC,d.kp!=null?{at:d.kpChecked}:null,'No featured viewing recommendation.']
  ];
  if('snow' in d)out.push(['NWS local snow reports','https://www.weather.gov/source/crh/snowmap.html?sid='+t.grid.slice(0,3).toLowerCase(),d.snow,'No assumption about accumulation.']);
  return out.map(([name,url,value,help])=>({name,url,ok:!!value,at:value?.at||null,help}));
}
function sourcesPage(d,t){
  return `<p>Checked ${stamp(Date.now())} for ${e(t.name)}. Times below show source readings or forecast updates when available. Conditions can change before the next check.</p>${card('Travel feeds',feeds(d,t).map(s=>`<div class="reading">${a(s.url,s.name+' →')} <b class="${s.ok?'good':'warn'}">${s.ok?'Available':'Check source'}</b><small>${s.at?(s.name==='NOAA aurora forecast'?'Retrieved ':'')+stamp(s.at)+' · ':''}${e(s.help)}</small></div>`).join(''))}
  ${card('Other reports',`<div id="report-status"><p>${a('/outdoors.html','DNR notices and operator reports →')}</p></div><p>We separate dated resort and club bulletins from automatic readings. Missing notices do not establish a reopening.</p><p>Camera timestamps come from each provider. We hide winter buoy gaps and omit stale readings. See ${a('/boats.html','lake gauges')} and ${a('/cameras.html','camera sources')}.</p>
  <p>Hunting estimates use local sunrise and sunset calculations for the county seat. The DNR publishes official times. Seasonal guides also use Open-Meteo estimates and NOAA forecasts.</p>`)}
  ${card('Report a problem',a('mailto:dblomqu1@gmail.com?subject='+encodeURIComponent(r.name+' source issue'),'Send a correction'))}`;
}
const countyNotes={
  Marquette:'Heading inland from Marquette toward Ishpeming on US-41? Compare the shoreline forecast with the airport reading near Sawyer. Snow and visibility can vary between the lake and the higher ground.',
  Houghton:'The hours here use Houghton, south of the Portage Lake Lift Bridge. If you cross into Hancock or continue up US-41, check the cameras on both sides and confirm your hunting zone for the spot you plan to use.',
  Dickinson:'Iron Mountain runs on Central Time. If you drive west from the Eastern Time part of the U.P. on US-2, these estimates already include the one-hour change. Check the zone for the place you will hunt.',
  Otsego:'For a trip into the Gaylord area, compare I-75 cameras with the forecast for M-32. A clear interstate gives little information about snow depth on a forest road. Check the DNR access map for the last part of your trip.',
  'Grand Traverse':'Traverse City is the reference point for these estimates. Heading south toward Kingsley or the Boardman River area? Check local access and weather before leaving US-31. Conditions along Grand Traverse Bay can differ from those inland.'
};
function countyPage(c){
  const zone=c.ct?'America/Chicago':ET;
  const day=new Date(calendar(Date.now(),zone)+'T12:00Z');
  const key=Object.keys(r.towns).find(k=>r.towns[k].county===c.name);
  const detail='/hunting.html?county='+encodeURIComponent(c.name);
  const times=[0,1].map(i=>{
    const date=new Date(+day+i*24*HOUR);
    const {sunrise,sunset}=sunTimes(date,c.lat,c.lon);
    const label=(i?'Tomorrow':'Today')+' · '+date.toLocaleDateString('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric'});
    return card(label,`<p class="sun-span"><strong>${clock(+sunrise-HOUR/2,zone)}</strong> to <strong>${clock(+sunset+HOUR/2,zone)}</strong></p><small>Sunrise ${clock(sunrise,zone)} · Sunset ${clock(sunset,zone)}</small>`);
  }).join('');
  const table='https://www.michigan.gov/dnr/managing-resources/laws/regulations/deer';
  const rules='https://www.michigan.gov/dnr/managing-resources/laws/regulations';
  const bulletin='https://content.govdelivery.com/accounts/MIDNR/bulletins/433ed2c';
  return `<div class="intro"><span class="eyebrow">${e(c.seat)} · ${c.ct?'Central':'Eastern'} Time</span>
    <h1>${e(c.name)} County hunting hours</h1>
    <p>General estimates at ${e(c.seat)}, Michigan, from 30 minutes before sunrise to 30 minutes after sunset. Check your season, species and zone before hunting.</p></div>
    <div class="pair">${times}</div>
    ${card('Confirm legal hours',`<p>The DNR corrected its 2026 tables on December 1. These local calculations may differ from the official times and do not establish an open season.</p><p>${a(bulletin,'Read the correction →')}</p>${group([['DNR deer hours & zone map',table],['Rules by species',rules],['Compare species',detail+'#species']])}`)}
    ${card('Planning around '+c.seat,`<p>${e(countyNotes[c.name])}</p>${group([['Local forecast','/weather.html?town='+key],['Road reports','/roads.html?town='+key],['Nearby cameras','/cameras.html?town='+key],['Access & public land',detail+'#access']])}`)}
    ${card('More hunting resources',group([['Choose a county',detail],['Hunting seasons',detail+'#seasons'],['Harvest map',detail+'#season-so-far'],['Find hunting land','https://www.michigan.gov/dnr/things-to-do/hunting/where']]))}`;
}

function render(view,key,d,county){
  if(county)key=Object.keys(r.towns).find(k=>r.towns[k].county===county.name)||key;
  const t=r.towns[key];
  const part={today,bridge:bridgePage,roads:roadsPage,weather:weatherPage,cameras:()=>cameraPage(t),boats:boatsPage,plan:planPage,outdoors:outdoorsPage,sources:sourcesPage};
  const title=county?county.name+' County Hunting Hours | '+r.name:titles[view];
  const path=county?'/hunting/'+slug(county.name)+'.html':view==='today'?'/':'/'+view+'.html';
  const canonical='https://'+r.domain+path;
  const desc=county?'Estimated shooting hours for '+county.seat+', Michigan, with official hunting tables, local conditions and county resources.':
    view==='today'?'Check Mackinac Bridge status, road reports, weather alerts, forecasts and cameras for '+(r.up?'Michigan’s Upper Peninsula.':'Northern Lower Michigan.'):
    title+' · Travel resources, current sources and local guidance for '+(r.up?'Michigan’s Upper Peninsula.':'Northern Lower Michigan.');
  const og='https://'+r.domain+(r.up?'/og-banner.jpg':'/Assets/og-banner.jpg');
  const content=county?countyPage(county):part[view](d,t);
  const level=content.includes('data-level ');
  return `<!doctype html><html lang="en" data-region="${r.region}"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${e(title)}</title><meta name="description" content="${e(desc)}"><link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}">
  <meta property="og:url" content="${canonical}"><meta property="og:image" content="${og}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/travel.css">
  ${level?'<script defer src="/level-cameras.js"></script>':''}
  <script defer src="/travel.js"></script>
  <script defer src="/_vercel/insights/script.js"></script><script defer src="/ga4.js"></script>
  ${view==='outdoors'?'<script defer src="/trail-notices.js"></script>':''}
  </head><body class="travel" data-view="${view}" data-key="${key}" data-rendered="${Date.now()}">
  ${header(county?"outdoors":view,key)}<main id="main">${view==='today'||county?'':`<div class="intro"><span class="eyebrow">${r.up?'Upper Peninsula':'Northern Michigan'}</span><h1>${e(title.split(' | ')[0])}</h1></div>`}
  ${content}</main>${footer}<dialog id="zoom"><form method="dialog">${level?'<button hidden type="button" id="camera-size">Show full frame</button>':''}<button autofocus>Close</button></form><div class="cam-frame"><img alt=""></div><p></p><a target="_blank" rel="noopener">Open source image →</a></dialog></body></html>`;
}
const slug=name=>name.toLowerCase().replaceAll(' ','-');
module.exports={header,render,feeds,slug,titles,headline,roadState,tomorrow,sortedCams};
