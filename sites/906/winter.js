// Reviewed notes remain explicitly dated if the operator feed is unavailable.
(() => {
  const $=id=>document.getElementById(id);
  const hills={
    marquette:['Marquette Mountain','www.marquettemountain.com/the-mountain/lift-terrain-status/'],
    brule:['Ski Brule','skibrule.com/brule-mountain/snow-conditions/'],
    snowriver:['Snowriver Mountain Resort','www.snowriver.com/mountain-info/mountain-report'],
    ripley:['Mont Ripley','www.mtu.edu/mont-ripley/'],
    bohemia:['Mount Bohemia','www.mtbohemia.com/current-conditions/'],
    powderhorn:['Big Powderhorn Mountain','bigpowderhorn.net/mountain-report/'],
    pine:['Pine Mountain','www.pinemountainresort.com/skiing/snow-report/'],
    porkies:['Porcupine Mountains','www.michigan.gov/skitheporkies/the-mountain/trail-and-snow-report'],
    norway:['Norway Mountain','norwaymt.com/'],
    zion:['Mount Zion','www.gogebic.edu/community/mtzion.html']
  };
  const reviewed={
    marquette:{date:'2026-12-20',headline:'Snowfield run · Snowfield Chair',base:'24–36 in',trails:'Groomed machine-made snow'},
    work:{date:'2026-12-21',runs:['Lower Ridge','Ridge','New Ridge','Contour','Lwr Contour Plaza','Chute','Upper Snowfield','Nastar',"Logan’s Run",'Skull Run','Upper Rocket','Rocket','East Rocket','Cliffs Ridge']},
    brule:{date:'2026-12-20',headline:'6 of 17 trails reported open',base:'36–60 in',trails:'Log Jam, Bunny, Bambi, Otterslide, Sunrise and North Forty. Snowshoe and North Forty chairs, Bambi rope tow.',making:'Timberdoodle, Hot Cider, Rapids and Big Bear'},
    snowriver:{date:'2026-12-21',headline:'6 of 53 primary trails listed',trails:'Including Superior, Jack’s Cutoff, Maiden Voyage and Sailor’s Delight.',making:'Privateer Park · more terrain as weather permits'}
  };
  const mqHours={'2026-12-21':'1–8 p.m.','2026-12-22':'10 a.m.–8 p.m.','2026-12-23':'10 a.m.–8 p.m.','2026-12-24':'10 a.m.–3 p.m.','2026-12-25':'Closed','2026-12-26':'9 a.m.–9 p.m.','2026-12-27':'9 a.m.–5 p.m.'};
  const central=['snowriver','brule','norway','zion','pine','powderhorn'];
  const today=id=>new Date().toLocaleDateString('en-CA',{timeZone:central.includes(id)?'America/Chicago':'America/Detroit'});
  const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const age=(d,id)=>(Date.parse(today(id))-Date.parse(d))/86400000;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const group=$('harvest-current')?'deer':$('closures')?'sled':'ski';
  let live={},checked='';
  function get(id){
    const r=live[id], old=reviewed[id];
    if(!r||old&&old.date>r.date)return old;
    if(old&&old.date===r.date&&old.headline===r.headline)return {...old,...Object.fromEntries(Object.entries(r).filter(([k,v])=>v!=null&&!old[k]))};
    return r;
  }
  function schedule(id,t){
    if(id==='marquette'&&mqHours[t])return mqHours[t]+' ET';
    if(id==='brule'&&t>='2026-12-18'&&t<='2027-01-03')return '9 a.m.–4 p.m. CT';
    if(id==='snowriver'&&t==='2026-12-21')return '9 a.m.–4 p.m. CT';
    if(id==='ripley'&&t>='2026-12-20'&&t<='2027-01-03')return t<'2026-12-26'?'Closed':'9 a.m.–5 p.m. ET';
    return '';
  }
  function status(id,full=false){
    const r=get(id), t=today(id), hours=schedule(id,t);
    const work=id==='marquette'?get('work'):null;
    const present=r&&age(r.date,id)>=0&&age(r.date,id)<=1;
    const bits=[];
    if(present) {
      bits.push('<small>Resort report · '+date(r.date)+'</small><strong>'+esc(r.headline)+'</strong>');
      if(r.base)bits.push('<span>Resort base · '+esc(r.base)+'</span>');
      if(full&&r.trails)bits.push('<span>'+esc(r.trails)+'</span>');
      if(r.making)bits.push('<span><b>Snowmaking</b> · '+esc(r.making)+'</span>');
    } else {
      bits.push('<small>'+(r?'Last report · '+date(r.date):'Operator information')+'</small><strong>'+(id==='bohemia'?'Natural snow only':'Check current operations')+'</strong>');
      if(full)bits.push('<span>'+(id==='bohemia'?'No snowmaking. Confirm the natural base and current opening with the mountain.':'Awaiting a fresh terrain report. Confirm lift and trail status with the operator.')+'</span>');
    }
    if(hours)bits.push('<span>Scheduled · '+date(t)+' · '+hours+'</span>');
    if(work&&age(work.date,id)>=0&&age(work.date,id)<=1){
      bits.push('<span><b>Snowmaking · '+date(work.date)+'</b> · '+esc(work.runs.slice(0,full?24:3).join(', '))+(full||work.runs.length<=3?'':' and more')+'</span>');
    }
    if(full){
      if(id!=='bohemia'&&!r?.making&&!work&&present)bits.push('<span>Snowmaking details unavailable</span>');
      const verified=checked&&live[id]&&live[id].date===r?.date;
      if(id!=='bohemia')bits.push('<small>'+(verified?'Source checked '+checked+' · ':'')+'Confirm operations before driving. Snowmaking does not mean a run is open.</small>');
      bits.push('<a href="https://'+hills[id][1]+'" target="_blank" rel="noopener">Resort conditions &amp; hours →</a>');
    }
    return bits.join('');
  }
  function render(){
    if(group==='deer'){
      const r=live.harvest;
      if(r&&r.date>='2026-12-21'&&Number.isInteger(r.total)){
        $('harvest-current').textContent=r.total.toLocaleString('en-US')+' statewide · preliminary · '+date(r.date)+' at '+r.time+' ET';
      }
      return;
    }
    if(group==='sled'){
      for(const article of document.querySelectorAll('[data-report]')){
        const id=article.dataset.report, r=live[id], time=article.querySelector('time');
        if(!r||r.date<time.dateTime)continue;
        if(r.date>time.dateTime){
          time.dateTime=r.date; time.textContent=date(r.date);
          article.querySelector('.report-note').textContent=r.headline+'. Check the linked source for trail details.';
          article.querySelector('.groom-note').textContent='Last grooming pass · unconfirmed';
          time.nextElementSibling.textContent=' · '+(age(r.date,id)===0?'today':age(r.date,id)+' days ago');
        }
        article.querySelector('.report-check').textContent='Source checked '+checked;
      }
      return;
    }
    if($('area-select')){
      const id=$('area-select').value, hill=hills[id];
      const card=$('card-'+id);
      if(!card)return;
      const title=card.querySelector('.area-name').textContent;
      const href=card.querySelector('.area-link').href;
      $('resort-report').innerHTML='<h2>'+esc(title)+'</h2>'+(hill?status(id,true):'<small>Nordic trail report</small><strong>Grooming date unconfirmed</strong><span>Check the latest skate deck and classic track report before heading out.</span><a href="'+esc(href)+'">Trail information →</a>');
      for(const key of Object.keys(hills)){
        const slot=$('report-'+key);
        if(slot)slot.innerHTML=status(key);
      }
    }
    const tile=id=>'<a class="winter-tile" href="/ski.html?area='+id+'"><b>'+hills[id][0]+' ↗</b>'+status(id)+'</a>';
    if($('winter-highlights'))$('winter-highlights').innerHTML='<div class="winter-heading"><h2>On the slopes</h2><a href="/ski.html">All ski areas →</a></div><div class="winter-grid">'+Object.keys(hills).slice(0,3).map(tile).join('')+'</div>';
    if($('ski-body'))$('ski-body').innerHTML='<div class="winter-grid">'+Object.keys(hills).map(tile).join('')+'</div>';
  }
  async function refresh(){
    if(document.hidden)return;
    render();
    try{
      const r=await fetch('/api/reports?group='+group,{signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error();
      const data=await r.json();
      live=data.reports||{};
      checked=new Date(data.checked).toLocaleString('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
      render();
    }catch{ /* Reviewed notes retain their original report dates. */ }
  }
  $('area-select')?.addEventListener('change',render);
  render();
  if(!document.hidden)refresh();
  setInterval(refresh,15*60*1000);
  document.addEventListener('visibilitychange',refresh);
})();
