// Reviewed notes remain explicitly dated if the operator feed is unavailable.
(() => {
  const $=id=>document.getElementById(id);
  const hills={
  "boyne": [
    "Boyne Mountain",
    "www.boynemountain.com/mountain-report"
  ],
  "nubs": [
    "Nub's Nob",
    "www.nubsnob.com/conditions-tables/"
  ],
  "crystal": [
    "Crystal Mountain",
    "www.crystalmountain.com/ski/cams-conditions/mountain-report"
  ],
  "highlands": [
    "The Highlands",
    "www.highlandsharborsprings.com/mountain-report"
  ],
  "caberfae": [
    "Caberfae Peaks",
    "caberfaepeaks.com/snow-report/"
  ],
  "shanty": [
    "Shanty Creek",
    "www.shantycreek.com/ski/conditions-cams/"
  ],
  "treetops": [
    "Treetops Resort",
    "www.treetops.com/live/"
  ],
  "otsego": [
    "Otsego Resort",
    "otsegoclub.com/mountain-information/"
  ],
  "hanson": [
    "Hanson Hills",
    "hansonhills.org/"
  ],
  "mcsauba": [
    "Mt. McSauba",
    "charlevoixmi.gov/331/Mt-McSauba"
  ]
};
  const reviewed={
    boyne:{date:'2026-12-21',headline:'2 of 65 runs · 2 of 12 lifts open',base:'20 in',trails:'Boyneland and Victor · groomed'},
    highlands:{date:'2026-12-20',headline:'1 of 55 runs · 1 of 8 lifts open',base:'17 in',trails:'Heather · Heather Express'},
    crystal:{date:'2026-12-21',headline:'1 of 59 runs · 1 of 8 lifts open',base:'0–15 in',trails:'Cheers To Lou (intermediate) · Buck Quad',xcClosed:true},
    nubs:{date:'2026-12-22',holidayClosure:'2026-12-25',headline:'4 runs · 2 lifts open',base:'up to 18 in',trails:'Sno Pro, Smooth Sailing, Easy Mile and Big Time · Green and Purple chairs',making:'Whenever temperatures allow'},
    caberfae:{date:'2026-12-22',headline:'0 of 27 runs · 0 of 5 lifts open',base:'0 in',making:'In progress',
      openingPlan:{date:'2026-12-26',hoursThrough:'2027-01-02',hours:'10 a.m.–8 p.m.',terrain:'Much of North and East Peaks hoped for; up to three chairs and one surface lift, not confirmed. South Peak closed at opening.'}},
    shanty:{date:'2026-12-21',headline:'0 of 42 runs · 0 of 7 lifts open',making:'Continuing as temperatures allow',holidayClosure:'2026-12-25',openingTarget:'2026-12-27'},
    hanson:{date:'2026-12-20',headline:'Downhill opening pending',trails:'Dec 21 opening announcement covers tubing only'},
    forbush:{date:'2026-12-19',headline:'240 loop and Linda’s Link · one classic track'},
    xchq:{date:'2026-12-18',headline:'Ungroomed · thin in places'}
  };
  const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Detroit'});
  const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const age=d=>(Date.parse(today())-Date.parse(d))/86400000;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const group=$('harvest-current')?'deer':$('closures')?'sled':'ski';
  let live={},checked='';
  function get(id){
    const r=live[id], old=reviewed[id];
    if(!r||old&&old.date>r.date)return old;
    if(old&&old.date===r.date&&old.headline===r.headline)return {...old,...r};
    return r;
  }
  const boyneClosure='2026-12-23';
  function schedule(id,t){
    if(t<'2026-12-21')return '';
    if(id==='boyne'&&t<='2027-01-02')return t<boyneClosure?'9 a.m.–8 p.m.':t===boyneClosure?'':t<'2026-12-26'?'9 a.m.–4:30 p.m.':'9 a.m.–9 p.m.';
    if(id==='crystal'&&t<='2026-12-24'||id==='nubs'&&t>='2026-12-21'&&t<='2026-12-22')return '9 a.m.–4:30 p.m.';
    return '';
  }
  function status(id,full=false){
    const r=get(id),t=today(),hours=schedule(id,t),bits=[];
    const plan=id==='caberfae'?r?.openingPlan:null;
    const planActive=plan&&t>=r.date&&t<=plan.hoursThrough;
    if(planActive&&t<=plan.date){
      bits.push('<span class="winter-alert">'+(t===plan.date?'Scheduled opening today':'Opening scheduled · '+date(plan.date))+' · '+esc(plan.hours)+' ET through Jan 2<small>Actual open terrain and lifts depend on conditions. '+(plan.terrain?esc(plan.terrain):'Check the resort for confirmation.')+' Announced '+date(r.date)+'.</small></span>');
    }
    const boyneNotice=id==='boyne'&&t>='2026-12-21'&&t<=boyneClosure;
    if(boyneNotice){
      const when=t===boyneClosure?'Closed today · Wed, Dec 23':'Upcoming closure · Wed, Dec 23';
      bits.push('<span class="winter-alert">'+when+'<small>No skiing or riding on Dec 23. Scheduled to resume Thu, Dec 24 at 9 a.m. ET.</small></span>');
      if(full)bits.push('<a href="https://globalconditionsfeed.azurewebsites.net/bm/printablereports">Boyne Mountain snow report →</a>');
    }
    const holiday=r?.holidayClosure, target=r?.openingTarget;
    // Carry the last explicit holiday notice through its date, based on the reviewed announcement. Do not imply terrain from hours.
    const knownHoliday=['nubs','shanty'].includes(id)&&t>='2026-12-22'&&t<='2026-12-25'?'2026-12-25':null;
    const closure=holiday||knownHoliday;
    if(closure&&t>=r?.date&&t<=closure){
      const when=t===closure?'Closed today · Christmas Day':'Upcoming closure · Dec 25';
      bits.push('<span class="winter-alert">'+when+'<small>Closed for snowmaking. See resort report.</small></span>');
    }
    const knownTarget=id==='shanty'&&(!r||r.date<='2026-12-21')?'2026-12-27':null;
    const opening=target||knownTarget;
    if(opening&&t>=r?.date&&t<=opening)bits.push('<span>Opening target · '+date(opening)+' · weather permitting; not confirmed</span>');
    // Keep prior terrain counts off the closure and reopening screens.
    if((boyneNotice&&t===boyneClosure)||closure&&t===closure){
      if(full&&closure===t)bits.push('<a href="https://'+hills[id][1]+'">Resort conditions &amp; hours →</a>');
      return bits.join('');
    }
    const priorClosure=id==='boyne'&&r?.date===boyneClosure||['nubs','shanty'].includes(id)&&t>'2026-12-25'&&r?.date==='2026-12-25';
    if(r&&!priorClosure&&age(r.date)>=0&&age(r.date)<=1){
      bits.push('<small>Resort report · '+date(r.date)+'</small><strong>'+esc(r.headline)+'</strong>');
      if(r.base)bits.push('<span>Resort base · '+esc(r.base)+'</span>');
      if(full&&r.trails)bits.push('<span>'+esc(r.trails)+'</span>');
      if(r.making)bits.push('<span><b>Snowmaking</b> · '+esc(r.making)+'</span>');
      else if(full)bits.push('<span>Snowmaking activity unconfirmed</span>');
    } else {
      bits.push('<small>'+(r?'Last report · '+date(r.date):'Operator information')+'</small><strong>Check current operations</strong>');
      if(r?.making&&age(r.date)<=7)bits.push('<span>Earlier snowmaking · '+esc(r.making)+'</span>');
    }
    if(hours)bits.push('<span>Scheduled · '+date(t)+' · '+hours+' ET</span>');
    if(planActive&&t>plan.date)bits.push('<span>Scheduled · '+date(t)+' · '+esc(plan.hours)+' ET (through Jan 2; check current operations)</span>');
    if(t>='2026-12-21'&&t<'2026-12-26'&&['treetops','otsego'].includes(id)&&(!r||r.date<='2026-12-21')){
      bits.push('<span>Opening target · Dec 26 · confirm with resort</span>');
      if(id==='treetops')bits.push('<span>Snowmaking focus · Birch Run, The Chute and Loafer (checked Dec 21)</span>');
    }
    if(full){
      if(checked&&live[id]&&r?.date===live[id].date)bits.push('<small>Source checked '+checked+'</small>');
      bits.push('<small>Snowmaking and scheduled hours do not confirm open runs. Check the operator before driving.</small>');
      bits.push('<a href="https://'+hills[id][1]+'" target="_blank" rel="noopener">Resort conditions &amp; hours →</a>');
    }
    return bits.join('');
  }
  function nordic(id,href){
    const key=id==='crystalxc'?'crystal':id, r=get(key);
    const checkedNote=checked&&live[key]&&live[key].date===r?.date?'<small>Source checked '+checked+'</small>':'';
    const t=today(), rain=id==='forbush'&&r?.date==='2026-12-19'&&t>='2026-12-19'&&t<='2026-12-26';
    const note=rain&&t>='2026-12-23'?'Reopening not yet confirmed':r&&age(r.date)>=0&&age(r.date)<=7&&(['xchq','forbush'].includes(id)||r.xcClosed)?date(r.date)+' · '+(['xchq','forbush'].includes(id)?esc(r.headline):'Nordic trails reported closed'):'Grooming date unconfirmed';
    const alert=rain?'<span class="winter-alert">'+(t<'2026-12-23'?'Planned rain closure · Wed, Dec 23.':t==='2026-12-23'?'Scheduled closed today · rain.':'Dec 23 rain closure was planned; check before traveling.')+' Reopening after rain not confirmed.</span><a href="https://www.skimichigan.org/?p=21464">Dec 19 club bulletin (republished) →</a>':'';
    return '<small>Nordic trail report</small><strong>'+note+'</strong>'+alert+checkedNote+'<span>Confirm the latest trail grooming and classic tracks before heading out.</span><a href="'+esc(href)+'">Trail information →</a>';
  }
  function sled(){
    for(const card of document.querySelectorAll('[data-report]')){
      const id=card.dataset.report,r=live[id],time=card.querySelector('time'),check=card.querySelector('.report-check');
      const prior=time.dateTime;
      check.textContent='';
      if(!r||prior&&(!r.date||r.date<prior))continue;
      check.textContent=(r.regional?'Regional source checked ':'Source checked ')+checked;
      if(!r.date||r.date===prior)continue;
      time.dateTime=r.date; time.textContent=date(r.date);time.setAttribute('data-age','');
      time.nextElementSibling.textContent=age(r.date)?' · '+age(r.date)+'d ago':' · today';
      card.querySelector('.report-note').textContent=r.headline+'. See the linked report for details.';
      card.querySelector('.groom-note').textContent='Last grooming pass · unconfirmed';
    }
  }
  function render(){
    if(group==='deer'){
      const r=live.harvest;
      if(r&&r.date>='2026-12-21'&&Number.isInteger(r.total)){
        $('harvest-current').textContent=r.total.toLocaleString('en-US')+' statewide · preliminary · '+date(r.date)+' at '+r.time+' ET';
      }
      return;
    }
    if(group==='sled')return sled();
    if($('area-select')){
      const id=$('area-select').value, hill=hills[id];
      const card=$('card-'+id);
      if(!card)return;
      const title=card.querySelector('.area-name').textContent;
      const href=card.querySelector('.area-link').href;
      $('resort-report').innerHTML='<h2>'+esc(title)+'</h2>'+(hill?status(id,true):nordic(id,href));
      if($('report-forbush'))$('report-forbush').innerHTML=nordic('forbush','https://forbushcorner.com/');
      for(const key of Object.keys(hills)){
        const slot=$('report-'+key);
        if(slot)slot.innerHTML=status(key);
      }
    }
    const tile=id=>'<a class="winter-tile" href="/ski.html?area='+id+'"><b>'+hills[id][0]+' ↗</b>'+status(id)+'</a>';
    if($('winter-highlights'))$('winter-highlights').innerHTML='<div class="winter-heading"><h2>On the slopes</h2><a href="/ski.html">All ski areas →</a></div><div class="winter-grid">'+Object.keys(hills).slice(0,3).map(tile).join('')+'</div>';

  }
  async function refreshNotices(){
    const box=$('sled-notices');
    if(!box)return;
    try{
      const res=await fetch('/api/reports?group=trails',{signal:AbortSignal.timeout(11000)});
      if(!res.ok)throw Error();
      const {reports,checked:stamp}=await res.json();
      const layers=[reports?.closures,reports?.reroutes].filter(Array.isArray);
      if(!layers.length)throw Error();
      const rows=layers.flat().filter(r=>r.use==='Snowmobile').sort((a,b)=>(a.status==='caution')-(b.status==='caution'));
      const when=new Date(stamp).toLocaleString('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
      box.innerHTML='<p class="stamp">'+(layers.length===2?'DNR map checked ':'Partial DNR data · checked ')+esc(when)+'</p>'+
        (rows.map(r=>'<p><b>'+esc(r.trail)+' · '+esc(r.county)+' County · '+(r.status==='closed'?'Mapped closure':r.status==='rerouted'?'Mapped reroute':r.status==='caution'?'Verify':'Notice')+'</b><br>'+esc(r.comment)+'</p>').join('')||'<p>No records returned. This does not confirm open trails.</p>');
    }catch{
      box.textContent='Live map data unavailable. Check the DNR map and the dated notices above.';
    }
  }
  async function refresh(){
    if(document.hidden||group==='ski'&&!$('area-select')&&!$('winter-highlights'))return;
    if(group==='sled')refreshNotices();
    render();
    try{
      const r=await fetch('/api/reports?group='+group+(group==='sled'?'&v=2':''),{signal:AbortSignal.timeout(12000)});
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
