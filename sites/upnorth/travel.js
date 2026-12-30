(() => {
  'use strict';
  const q=selector=>document.querySelector(selector);
  const {view,key,rendered}=document.body.dataset;
  const up=document.documentElement.dataset.region==='up';
  const townKey=up?'906-yooper-city':'upnorth-goose-city';
  const pref={read(k){try{return localStorage.getItem(k)}catch{return null}},
    write(k,v){try{localStorage.setItem(k,v)}catch{}}};
  const url=new URL(location.href);
  const select=q('.topbar select');
  const saved=pref.read(townKey);
  const valid=k=>select&&[...select.options].some(option=>option.value===k);
  const town=url.searchParams.get('town');
  if(view==='today'){
    const old={roads:'roads.html',cameras:'cameras.html',bridge:'bridge.html',beaches:'boats.html#beaches',ferries:'boats.html#ferries',alerts:'weather.html#alerts',water:'boats.html',oredock:'boats.html#oredock',locks:'boats.html#locks',trails:'outdoors.html#trails',weekend:'plan.html#events',snow:'weather.html#snow',fallcolor:'fall.html',weather:'weather.html'};
    const hash=url.hash.slice(1);
    if(Object.hasOwn(old,hash)){location.replace('/'+old[hash]);return}
  }
  if(valid(town)){
    select.value=town;
    if(town!==saved)pref.write(townKey,town);
  }else if(valid(saved)&&view!=="county"){
    if(key&&key!==saved&&view!=="county"){
      url.searchParams.set('town',saved);location.replace(url);return;
    }
    select.value=saved;
  }
  if(select)select.addEventListener('change',()=>{
    const chosen=select.value;
    pref.write(townKey,chosen);
    const next=view==='county'?new URL('/',location):new URL(location.href);
    next.searchParams.set('town',chosen);
    const config=select.selectedOptions[0].dataset;
    if(config.county&&(up||config.county!=='Mackinac'))pref.write(up?'up906-hunt-county':'upnorth-hunt-county',config.county);
    try{localStorage.removeItem(up?'ski_area_906':'ski_area_upnorth')}catch{}
    if(location.pathname==='/hunting.html'&&config.county&&(up||config.county!=='Mackinac')){
      next.searchParams.set('county',config.county);pref.write(up?'up906-hunt-county':'upnorth-hunt-county',config.county);
    }
    if(location.pathname==='/ski.html')next.searchParams.delete('area');
    location.assign(next);
  });
  if(valid(select?.value)&&(valid(town)||valid(saved))){
    document.querySelectorAll('a[href^="/"]').forEach(link=>{
      const dest=new URL(link.href);
      if(dest.origin===location.origin&&/^\/(?:|(?:roads|cameras|weather|sources|bridge|boats|outdoors|plan)\.html)$/.test(dest.pathname)){
        dest.searchParams.set('town',select.value);
        link.href=dest.href;
      }
    });
  }
  // Keep official closures above the nearest-first regional club reports.
  const reports=q('.reports'),point=select?.selectedOptions[0]?.dataset;
  if(reports&&point?.lat){
    const distance=el=>Math.hypot((point.lat-el.dataset.lat)*69,(point.lon-el.dataset.lon)*48);
    [...reports.querySelectorAll('article[data-report][data-lat][data-lon]')]
      .sort((a,b)=>distance(a)-distance(b)).forEach(el=>reports.append(el));
  }
  function showSection(){
    if(!location.hash)return;
    const node=document.getElementById(location.hash.slice(1));
    const fold=node?.closest('details.hunt-fold');
    if(fold){fold.open=true;requestAnimationFrame(()=>node.scrollIntoView())}
  }
  showSection();
  addEventListener('hashchange',showSection);
  const dialog=q('#zoom'),list=[...document.querySelectorAll('[data-camera]')];
  function missing(img){
    if(img.closest('.film')){
      img.hidden=true;img.nextElementSibling.hidden=false;
    }else if(img.closest('.radar')){
      img.hidden=true;img.nextElementSibling.textContent='Open NWS radar ↗';
    }
  }
  for(const img of document.querySelectorAll('.film img,.radar img')){
    img.addEventListener('error',()=>missing(img));
    img.addEventListener('load',()=>{img.hidden=false;if(img.closest('.film'))img.nextElementSibling.hidden=true});
    if(img.complete&&!img.naturalWidth)missing(img);
  }
  for(const c of list)c.addEventListener('click',ev=>{
    const img=c.querySelector('img');
    if(!dialog?.showModal||img.hidden||ev.metaKey||ev.ctrlKey)return;
    ev.preventDefault();
    dialog.querySelector('img').src=img.currentSrc||img.src;
    dialog.querySelector('img').alt=c.dataset.camera;
    dialog.querySelector('p').textContent=c.dataset.camera;
    dialog.querySelector('a').href=c.href;
    dialog.showModal();
  });
  q('#cam-filter')?.addEventListener('input',ev=>{
    const needle=ev.target.value.toLowerCase().replace(/[-\s]/g,'');
    let count=0;
    for(const c of list){
      const text=(c.dataset.camera+(c.href.includes('mackinacbridge.org')?' bridge':'')).toLowerCase().replace(/[-\s]/g,'');
      c.hidden=!text.includes(needle);
      if(!c.hidden)count++;
    }
    q('#cam-count').textContent=count?count+' camera'+(count===1?'':'s'):'No cameras match. Try another town or road.';
  });
  if(list.length)setInterval(()=>{
    if(document.hidden)return;
    for(const c of list){
      const bounds=c.getBoundingClientRect();
      if(c.hidden||bounds.bottom<0||bounds.top>innerHeight)continue;
      c.querySelector('img').src=c.href+'?t='+Math.floor(Date.now()/60000);
    }
  },60000);
  q('#event-form')?.addEventListener('submit',ev=>{
    ev.preventDefault();
    const form=new FormData(ev.target);
    const body=['Event','Date','Town and venue','Event page'].map((label,i)=>label+': '+form.get(['event','when','venue','url'][i])).join('\n');
    location.href='mailto:dblomqu1@gmail.com?subject='+encodeURIComponent((up?'906':'Up North')+' event suggestion')+'&body='+encodeURIComponent(body);
  });
  const changes=q('#changes');
  if(changes){
    const now=JSON.parse(changes.dataset.snapshot);
    const storage='travel.v1.'+key;
    let history={};
    try{history=JSON.parse(pref.read(storage))||{}}catch{}
    const yesterday=new Date(Date.parse(now.day+'T12:00Z')-86400000).toISOString().slice(0,10);
    const prev=history[yesterday],diff=[];
    if(prev){
      if(prev.bridge&&now.bridge&&prev.bridge!==now.bridge)diff.push('Bridge notice changed to '+now.bridge);
      for(const k of ['roads','alerts']){
        if(!Array.isArray(prev[k])||!Array.isArray(now[k]))continue;
        for(const item of new Set(now[k]))if(!prev[k].includes(item))diff.push('New listing · '+item);
        for(const item of new Set(prev[k]))if(!now[k].includes(item))diff.push('No longer listed · '+item+'. Check the source before traveling.');
      }
      if(diff.length){
        changes.hidden=false;
        const title=document.createElement('strong');title.textContent='Changes since your visit yesterday';
        changes.append(title);
        for(const line of diff.slice(0,5)){const p=document.createElement('p');p.textContent=line;changes.append(p)}
      }
    }
    for(const k of ['bridge','roads','alerts'])if(now[k]==null)now[k]=history[now.day]?.[k];
    pref.write(storage,JSON.stringify({[yesterday]:prev,[now.day]:now}));
  }
  async function report(group){
    const res=await fetch('/api/reports?group='+group,{signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error();
    return res.json();
  }
  const winter=q('#winter-line');
  if(winter&&winter.textContent.startsWith('Check')){
    const labels={marquette:'Marquette Mountain',brule:'Ski Brule',snowriver:'Snowriver',powderhorn:'Big Powderhorn',ripley:'Mont Ripley',boyne:'Boyne Mountain',crystal:'Crystal Mountain',caberfae:'Caberfae',nubs:"Nub’s Nob",shanty:'Shanty Creek',snowsnake:'Snow Snake',hanson:'Hanson Hills'};
    report('ski').then(({reports})=>{
      const id=Object.keys(labels).find(id=>{
        const zone=['brule','snowriver','powderhorn'].includes(id)?'America/Chicago':'America/Detroit';
        const day=new Date().toLocaleDateString('en-CA',{timeZone:zone});
        return reports[id]?.date===day&&reports[id]?.headline&&reports[id].headline.length<75;
      });
      if(id)winter.textContent=labels[id]+' · '+reports[id].headline+' · '+new Date(reports[id].date+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
    }).catch(()=>{});
  }
  const panel=q('#report-status');
  if(panel){
    for(const [g,label] of Object.entries({trails:'DNR trail layers',ski:'Ski operators',sled:'Snowmobile reports'})){
      const p=document.createElement('p');panel.append(p);p.textContent=label+' · Checking…';
      report(g).then(r=>{
        const n=Object.keys(r.reports).length,total=n+r.unavailable.length;
        p.textContent=label+' · '+n+' of '+total+' sources returned data · '+new Date(r.checked).toLocaleString('en-US',{timeZone:'America/Detroit',timeZoneName:'short'});
      }).catch(()=>{p.textContent=label+' · Check source'});
    }
  }
  // Recheck server readings on long visits, including after unlocking a phone.
  if(['today','bridge','roads','weather','sources','boats','county'].includes(view)){
    const refresh=()=>{
      if(document.hidden||dialog?.open||document.activeElement?.matches('input,select,textarea'))return;
      if(Date.now()-Number(rendered)>300000)location.reload();
    };
    setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    addEventListener('pageshow',event=>{if(event.persisted)refresh()});
  }
})();
