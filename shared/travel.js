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
  const buddy=q('.brief .buddy');
  if(buddy){
    const lines=q('#buddy-line').children;
    const production=view==='today'&&url.hostname.replace(/^www\./,'')===(up?'906dashboard.com':'upnorthdashboard.com');
    // The site's GA4 tag loads after this deferred script. Preserve early taps
    // without delaying the saying or requesting any additional scripts.
    const ready=new Promise(resolve=>{
      if(document.readyState==='complete')resolve();
      else document.addEventListener('DOMContentLoaded',resolve,{once:true});
    });
    function recordTap(event){
      if(!production||!event.isTrusted)return;
      const method=event.target.closest('.scene')?'character':event.target.closest('.speech')?'speech_bubble':'button';
      ready.then(()=>{
        try{window.gtag?.('event','mascot_tap',{content_type:up?'moose':'goose',method})}catch{}
      });
    }
    let index=0;
    buddy.addEventListener('click',event=>{
      lines[index].setAttribute('aria-hidden','true');
      index=(index+1)%lines.length;
      lines[index].setAttribute('aria-hidden','false');
      recordTap(event);
      // Replay the short weather animation only when requested.
      buddy.getAnimations?.({subtree:true}).forEach(animation=>{animation.currentTime=0;animation.play()});
    });
    buddy.disabled=false;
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
  let zoomed=null;
  const size=q('#camera-size');
  function fullFrame(full){
    if(!size)return;
    dialog.classList.toggle('full-frame',full);
    size.textContent=full?'Crop edges':'Show full frame';
  }
  size?.addEventListener('click',()=>fullFrame(!dialog.classList.contains('full-frame')));
  function showImage(c){
    const source=c.querySelector('img'),large=source.cloneNode();
    large.removeAttribute('loading');
    large.alt=c.dataset.camera;
    dialog.querySelector('img').replaceWith(large);
    const leveled=source.classList.contains('leveled');
    if(size)size.hidden=source.hidden||!leveled;
    const status=source.hidden?' · Image unavailable':'';
    dialog.querySelector('p').textContent=c.dataset.camera+status;
    dialog.querySelector('a').href=c.href;
    dialog.querySelector('a').textContent=leveled?'Open original MDOT image →':'Open source image →';
  }
  function updateImage(img,ok){
    const c=img.closest('[data-camera]');
    img.hidden=!ok;
    if(c){
      if(ok&&img.hasAttribute('data-level'))window.levelCamera?.(img);
      img.nextElementSibling.hidden=ok;
      if(c===zoomed&&dialog.open)showImage(c);
    }else if(!ok&&img.closest('.radar'))img.nextElementSibling.textContent='Open NWS radar ↗';
  }
  for(const img of document.querySelectorAll('.film img,.radar img')){
    img.addEventListener('error',()=>updateImage(img,false));
    img.addEventListener('load',()=>updateImage(img,true));
    if(img.complete)updateImage(img,img.naturalWidth>0);
  }
  dialog?.addEventListener('close',()=>{zoomed=null});
  for(const c of list)c.addEventListener('click',ev=>{
    const img=c.querySelector('img');
    if(!dialog?.showModal||img.hidden||ev.metaKey||ev.ctrlKey)return;
    ev.preventDefault();
    zoomed=c;
    fullFrame(false);
    showImage(c);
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
      if(c!==zoomed&&(c.hidden||bounds.bottom<0||bounds.top>innerHeight))continue;
      const img=c.querySelector('img'),frame=new URL(img.src);
      frame.searchParams.set('t',Math.floor(Date.now()/60000));
      img.src=frame.href;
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
    const prev=history[yesterday],today=history[now.day]||{};
    function compare(){
      const diff=[];
      if(prev){
        if(prev.bridge&&now.bridge&&prev.bridge!==now.bridge)diff.push('Bridge notice changed to '+now.bridge);
        for(const k of ['alerts','roads','trails']){
          if(!Array.isArray(prev[k])||!Array.isArray(now[k]))continue;
          for(const item of new Set(now[k]))if(!prev[k].includes(item))diff.push('New listing · '+item);
          for(const item of new Set(prev[k]))if(!now[k].includes(item)){
            diff.push('No longer listed · '+item+(k==='trails'?'. Check the DNR map and local signs before using the trail.':'. Check the source before traveling.'));
          }
        }
      }
      if(diff.length){
        changes.hidden=false;
        const title=document.createElement('strong');title.textContent='Changes since your visit yesterday';
        changes.replaceChildren(title);
        for(const line of diff.slice(0,5)){const p=document.createElement('p');p.textContent=line;changes.append(p)}
        if(diff.length>5){
          const more=document.createElement('details'),summary=document.createElement('summary');
          summary.textContent='See '+(diff.length-5)+' more changes';more.append(summary);
          for(const line of diff.slice(5)){const p=document.createElement('p');p.textContent=line;more.append(p)}
          changes.append(more);
        }
      }
      // Only compare complete snapshots. Retain good readings across temporary gaps.
      for(const k of ['bridge','roads','alerts','trails'])if(now[k]!=null)today[k]=now[k];
      pref.write(storage,JSON.stringify({[yesterday]:prev,[now.day]:today}));
    }
    compare();
    report('trails').then(({reports,checked})=>{
      const age=Date.now()-Date.parse(checked);
      if(!(age>=-600000&&age<=3600000)||![reports.closures,reports.reroutes].every(Array.isArray))return;
      const names=reports.closures.concat(reports.reroutes)
        .filter(n=>n.county===point?.county&&n.status!=='caution'&&n.trail&&n.use)
        .map(n=>n.trail+' · '+n.use+' · '+n.county+' County · '+n.status);
      now.trails=[...new Set(names)];
      compare();
    }).catch(()=>{});
  }

  async function report(group){
    const res=await fetch('/api/reports?group='+group,{signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error();
    return res.json();
  }
  const labels={marquette:'Marquette Mountain',brule:'Ski Brule',snowriver:'Snowriver',powderhorn:'Big Powderhorn',ripley:'Mont Ripley',boyne:'Boyne Mountain',crystal:'Crystal Mountain',caberfae:'Caberfae',nubs:"Nub’s Nob",shanty:'Shanty Creek',snowsnake:'Snow Snake',hanson:'Hanson Hills',treetops:'Treetops',highlands:'The Highlands',mcsauba:'Mt. McSauba',forbush:'Forbush Corner',xchq:'Cross Country Ski HQ',work:'Marquette operations'};
  const winter=q('#winter-line');
  if(winter&&winter.textContent.startsWith('Check')){
    report('ski').then(({reports})=>{
      const id=winter.dataset.areas.split(',').find(id=>{
        const zone=['brule','snowriver','powderhorn'].includes(id)?'America/Chicago':'America/Detroit';
        const day=new Date().toLocaleDateString('en-CA',{timeZone:zone});
        return labels[id]&&!reports[id]?.undated&&(reports[id]?.boardDate||reports[id]?.date)===day&&reports[id]?.headline&&reports[id].headline.length<75;
      });
      if(id){
        const r=reports[id],asOf=r.boardDate||r.date;
        const note=id==='marquette'&&/^Snowfield,/.test(r.headline)?'Trail report posted'+(r.hours?' · '+r.hours:''):r.headline;
        winter.textContent=labels[id]+' · '+note+' · '+new Date(asOf+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
      }
    }).catch(()=>{});
  }
  const panel=q('#report-status');
  if(panel){
    for(const [g,label] of Object.entries({trails:'DNR trail layers',ski:'Ski operators',sled:'Snowmobile reports'})){
      const p=document.createElement('p');panel.append(p);p.textContent=label+' · Checking…';
      report(g).then(r=>{
        const n=Object.keys(r.reports).length,total=n+r.unavailable.length;
        const time=new Date(r.checked).toLocaleString('en-US',{timeZone:'America/Detroit',timeZoneName:'short'});
        p.textContent=label+' · '+n+' of '+total+' sources returned data · '+time;
        if(r.unavailable.length){
          const missing=document.createElement('small');
          missing.textContent='No automatic report from '+r.unavailable.map(id=>labels[id]||id).join(', ')+'. Use dated updates or check the source.';
          p.append(missing);
        }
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
