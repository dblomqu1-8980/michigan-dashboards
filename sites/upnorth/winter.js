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
  ],
  "snowsnake": ["Snow Snake Ski & Golf","snowsnake.net/"]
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
  // Operator reports reviewed Dec 26. Use only after the review timestamp,
  // and let newer live reports override them. Treetops' bulletin has a year typo;
  // the reviewed opening-day snapshot is not a perpetual live status.
  const dec26Reviewed={
    caberfae:{date:'2026-12-26',headline:'6 slopes · 2 lifts listed open',base:'Up to 24 in',making:'As temperatures allow',hoursPlan:{through:'2027-01-02',hours:'10 a.m.–8 p.m.'},trails:'Smiling Irishman, Shelter, Easy Street, Ski Shop and Lower Canyon have lift service; Hot Dog open without carpet service.'},
    nubs:{date:'2026-12-26',headline:'At least 4 runs · 4 lifts plus Space Worm open',base:'up to 20 in',details:'Nordic trails closed · Night skiing delayed',making:'Whenever temperatures allow'},
    treetops:{date:'2026-12-26',headline:'3 slopes · 2 lifts plus 1 carpet listed open',base:'10–18 in',trails:'Birch Run, The Chute and Loafer planned; lifts 1 and 4 and Snowbelt Carpet.',details:'Nordic trails open for hiking, not confirmed for skiing.'},
    shanty:{date:'2026-12-23',headline:'0 of 42 runs · 0 of 7 lifts open',openingTarget:'2026-12-27',openingDetails:'9 a.m.–4:30 p.m. ET; Purple Chair and Magic Carpet planned. Named runs pending.',making:'Continuing as temperatures allow'},
    forbush:{date:'2026-12-26',headline:'2 km machine-made loop skiable · 9 a.m.–5 p.m. ET',details:'Additional 1.3 km on Ridge being prepared; watch for ice under ungroomed snow.'},
    xchq:{date:'2026-12-26',headline:'Machine-made practice field available for lessons and demos · main trails open for winter hiking'}
  };
  const dec28Forbush={date:'2026-12-27',forDate:'2026-12-28',headline:'About half the trail system closed for snowmaking · 9 a.m.–5 p.m. ET',details:'Ask at the shop which trails are open. Grooming and available distance may change.'};
  // Reviewed Dec 29 operator announcements, used as dated fallbacks if a
  // source temporarily fails. A newer bulletin still overrides the snapshot.
  const dec29Reviewed={
    forbush:{date:'2026-12-28',forDate:'2026-12-29',kind:'terrain-plan',headline:'240 Loop and Ridge planned · about 2.8 km · 9 a.m.–5 p.m. ET',details:'Linda’s Link (0.5 km) still pending. Confirm available loops and grooming.'},
    shanty:{date:'2026-12-28',headline:'6 of 42 runs · 2 of 7 lifts open',making:'Continuing as temperatures allow',holidayHours:{from:'2026-12-28',through:'2027-01-03',hours:'9 a.m.–4:30 p.m.'}},
    hanson:{date:'2026-12-29',headline:'Downhill skiing not yet open',tubingPlan:{from:'2026-12-29',through:'2027-01-03',hours:'11 a.m.–5 p.m.'}}
  };
  const dec30Reviewed={
    forbush:{date:'2026-12-29',forDate:'2026-12-30',kind:'terrain-plan',headline:'Linda’s Link and Ridge planned · about 1.5 km',details:'Snowmaking continues; confirm available loops and grooming.',hoursPlan:{from:'2026-12-30',through:'2027-01-04',hours:'9 a.m.–5 p.m.'}},
    xchq:{date:'2026-12-29',headline:'Machine-made practice field · main trails snow-free, open for walking',details:'Dec 30 hills expected to have snow coverage; training loop still being prepared. Confirm actual coverage.',source:'nordic-bulletin'},
    treetops:{date:'2026-12-30',undated:true,headline:'4 slopes · 2 lifts plus 1 carpet listed open',base:'10–18 in',details:'Nordic trails open for hiking, not confirmed for skiing.',todayHours:'9 a.m.–8 p.m.'},
    mcsauba:{date:'2026-12-30',undated:true,headline:'Downhill skiing not yet open',details:'City says opening depends on weather; regular operating hours apply only when open.'},
    snowsnake:{date:'2026-12-30',undated:true,headline:'Limited skiing and boarding scheduled to open Dec 30',details:'Actual open terrain not yet confirmed. Tubing not yet open per operator.',todayHours:'10 a.m.–9 p.m.'}
  };
  const dec30Ready=()=>new Date().getTime()>=Date.parse('2026-12-30T13:06:00Z');
  const dec29Ready=()=>new Date().getTime()>=Date.parse('2026-12-29T13:06:00Z');
  const dec26Ready=()=>new Date().getTime()>=Date.parse('2026-12-26T12:46:00Z');
  // Christmas Day mountain report. Keep these named trails and base as a dated snapshot.
  const crystalChristmas={date:'2026-12-25',headline:'1 of 59 runs · 1 of 8 lifts open',base:'0–15 in',trails:'Cheers To Lou (intermediate) · Buck chair',making:'Planned as weather and conditions permit',xcClosed:true};
  const nubsChristmasBulletin='https://www.nubsnob.com/christmas-day-at-nubs-nob-4/';
  const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Detroit'});
  const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const age=d=>(Date.parse(today())-Date.parse(d))/86400000;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const group=$('harvest-current')?'deer':$('closures')?'sled':'ski';
  let live={},checked='';
  const forbushBulletin={date:'2026-12-30',source:'nordic-bulletin',kind:'partial-loop',
    headline:'Linda’s Link and Ridge · about 1.5 km expected for skiing',
    details:'Crews are grooming machine-made snow. Sections of the 240 Loop will be available as completed. Check which sections are skiable.',
    hoursPlan:{from:'2026-12-30',through:'2027-01-04',hours:'9 a.m.–5 p.m.'}};
  const newYearReviewed={
    hanson:{date:'2026-12-31',through:'2027-01-03',headline:'Limited opening · Bunny Hill and Bill Bonkowski Learn to Ski Area',
      details:'Bunny Hill lift only. All other downhill runs and lifts remain closed.',
      hoursPlan:{from:'2026-12-31',through:'2027-01-03',hours:'11 a.m.–5 p.m.'},
      tubingPlan:{from:'2026-12-31',through:'2027-01-03',hours:'11 a.m.–5 p.m.'}},
    forbush:{date:'2026-12-31',source:'nordic-bulletin',kind:'open-distance',
      headline:'3.3 km of two-way machine-made trails reported open',details:'Groomed for skate and classic skiing.',
      hoursPlan:{from:'2026-12-31',through:'2027-01-04',hours:'9 a.m.–5 p.m.'}}
  };
  function get(id){
    const latest=newYearReviewed[id];
    if(latest&&new Date().getTime()>=Date.parse('2027-01-01T13:08:00Z')){
      const current=live[id];
      if(!current||current.date<latest.date||
        (id==='forbush'&&current.date===latest.date&&current.headline==='New trail bulletin · check current conditions'))return latest;
    }
    if(id==='forbush'&&new Date().getTime()>=Date.parse('2026-12-31T13:06:00Z')){
      const current=live[id];
      if(!current||current.date<forbushBulletin.date||
        (current.date===forbushBulletin.date&&current.headline==='New trail bulletin · check current conditions'))return forbushBulletin;
    }
    const r=live[id], old=dec30Ready()&&dec30Reviewed[id]?dec30Reviewed[id]:dec29Ready()&&dec29Reviewed[id]?dec29Reviewed[id]:id==='forbush'&&new Date().getTime()>=Date.parse('2026-12-28T13:06:00Z')?dec28Forbush:dec26Ready()&&dec26Reviewed[id]?dec26Reviewed[id]:id==='crystal'&&today()>=crystalChristmas.date?crystalChristmas:reviewed[id];
    if(!r||old&&old.date>r.date)return old;
    if(old&&old.date===r.date&&old.headline===r.headline){
      const merged={...old,...r};
      // Do not resurrect superseded evening hours from a cached old response.
      if(id==='shanty'&&old.holidayHours?.hours&&!r.holidayHours?.hours)merged.holidayHours=old.holidayHours;
      return merged;
    }
    if(id==='forbush'&&old?.date===r.date&&old.forDate&&!r.forDate)return old;
    if(id==='xchq'&&old?.date===r.date&&r.headline==='New trail bulletin · check tracks and grooming')return old;
    return r;
  }
  const boyneClosure='2026-12-23';
  function schedule(id,t){
    if(t<'2026-12-21')return '';
    if(id==='boyne'&&t<='2027-01-02')return t<boyneClosure?'9 a.m.–8 p.m.':t===boyneClosure?'':t<'2026-12-26'?'9 a.m.–4:30 p.m.':'9 a.m.–9 p.m.';
    if(id==='crystal'&&t==='2026-12-25')return 'noon–9 p.m.';
    if(id==='nubs'&&t==='2026-12-26')return '9 a.m.–4:30 p.m.';
    if(id==='treetops'&&t==='2026-12-26'&&dec26Ready())return '9 a.m.–8 p.m.';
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
    const nubsPlan=id==='nubs'&&t>='2026-12-25'&&t<='2026-12-26';
    if(nubsPlan&&t==='2026-12-25'){
      bits.push('<span>Lifts scheduled to resume Dec 26 · 9 a.m.–4:30 p.m. ET · limited terrain (Dec 25 resort bulletin).</span>');
      if(full)bits.push('<a href="'+nubsChristmasBulletin+'">Dec 25 resort bulletin →</a>');
    }
    const knownTarget=id==='shanty'&&(!r||r.date<='2026-12-21')?'2026-12-27':null;
    const opening=target||knownTarget;
    if(opening&&t>=r?.date&&t<=opening)bits.push('<span>Opening target · '+date(opening)+' · weather permitting; not confirmed'+(r?.openingDetails?' · '+esc(r.openingDetails):'')+'</span>');
    // Keep prior terrain counts off the closure and reopening screens.
    if((boyneNotice&&t===boyneClosure)||closure&&t===closure){
      if(full&&closure===t)bits.push('<a href="https://'+hills[id][1]+'">Resort conditions &amp; hours →</a>');
      return bits.join('');
    }
    const priorClosure=id==='boyne'&&r?.date===boyneClosure||['nubs','shanty'].includes(id)&&t>'2026-12-25'&&r?.date==='2026-12-25';
    const inWindow=r?.through?t<=r.through:age(r?.date)<=(r?.undated?0:1);
    if(r&&!priorClosure&&age(r.date)>=0&&inWindow){
      bits.push('<small>'+(r.undated?'Operator notice checked · ':'Resort report · ')+date(r.date)+'</small><strong>'+esc(r.headline)+'</strong>');
      if(r.base)bits.push('<span>Resort base · '+esc(r.base)+'</span>');
      if((full||id==='crystal'&&t===crystalChristmas.date&&r.date===t)&&r.trails)bits.push('<span>'+esc(r.trails)+'</span>');
      if(r.details)bits.push('<span>'+esc(r.details)+'</span>');
      if(r.making)bits.push('<span><b>Snowmaking</b> · '+esc(r.making)+'</span>');
      else if(full)bits.push('<span>Snowmaking activity unconfirmed</span>');
    } else {
      bits.push('<small>'+(r?(r.undated?'Last source check · ':'Last report · ')+date(r.date):'Operator information')+'</small><strong>Check current operations</strong>');
      if(r?.making&&age(r.date)<=7)bits.push('<span>Earlier snowmaking · '+esc(r.making)+'</span>');
    }
    if(r?.todayHours&&r.date===t)bits.push('<span>Scheduled · '+date(t)+' · '+esc(r.todayHours)+' ET (verify current operations)</span>');
    if(hours)bits.push('<span>Scheduled · '+date(t)+' · '+hours+' ET'+(nubsPlan?' (Dec 25 bulletin)':'')+'</span>');
    if(nubsPlan&&t==='2026-12-26'){
      if(!r||r.date<t)bits.push('<span>Limited terrain planned; actual open runs and lifts not confirmed.</span>');
      if(full)bits.push('<a href="'+nubsChristmasBulletin+'">Dec 25 resort bulletin →</a>');
    }
    if(id==='shanty'&&r?.holidayHours&&t>=r.holidayHours.from&&t<=r.holidayHours.through)bits.push('<span>Scheduled · '+date(t)+' · '+esc(r.holidayHours.hours||(t==='2026-12-28'||t==='2027-01-03'?'9 a.m.–4:30 p.m.':'9 a.m.–9 p.m.'))+' ET (holiday schedule; check current operations)</span>');
    const shortDate=d=>date(d).split(',')[0];
    if(r?.hoursPlan&&t>=(r.hoursPlan.from||r.date)&&t<=r.hoursPlan.through)bits.push('<span>Scheduled · '+date(t)+' · '+esc(r.hoursPlan.hours)+' ET (through '+shortDate(r.hoursPlan.through)+'; check current operations)</span>');
    if(id==='hanson'&&r?.tubingPlan&&t>=r.tubingPlan.from&&t<=r.tubingPlan.through)bits.push('<span>Tubing · scheduled '+shortDate(r.tubingPlan.from)+'–'+shortDate(r.tubingPlan.through)+', '+esc(r.tubingPlan.hours)+' ET ('+shortDate(r.date)+' operator bulletin)</span>');
    if(planActive&&t>plan.date)bits.push('<span>Scheduled · '+date(t)+' · '+esc(plan.hours)+' ET (through Jan 2; check current operations)</span>');
    if(t>='2026-12-21'&&t<'2026-12-26'&&['treetops','otsego'].includes(id)&&(!r||r.date<='2026-12-21')){
      bits.push('<span>Opening target · Dec 26 · confirm with resort</span>');
      if(id==='treetops')bits.push('<span>Snowmaking focus · Birch Run, The Chute and Loafer (checked Dec 21)</span>');
    }
    if(full){
      if(id==='snowsnake')bits.push('<a href="https://snowsnake.net/ski-board-rates-hours/">Operator hours →</a>');
      if(checked&&live[id]&&r?.date===live[id].date)bits.push('<small>Source checked '+checked+'</small>');
      bits.push('<small>Snowmaking and scheduled hours do not confirm open runs. Check the operator before driving.</small>');
      bits.push('<a href="https://'+hills[id][1]+'" target="_blank" rel="noopener">Resort conditions &amp; hours →</a>');
    }
    return bits.join('');
  }
  function nordic(id,href){
    const key=id==='crystalxc'?'crystal':id, r=get(key);
    const checkedNote=checked&&live[key]&&live[key].date===r?.date?'<small>Source checked '+checked+'</small>':'';
    const t=today();
    // The Dec 23 trail bulletin supersedes the Dec 19 rain notice. A planned
    // reopening is not a grooming or trail availability report.
    const reopening=id==='forbush'&&(!r||r.date<='2026-12-23')&&t>='2026-12-24'&&t<='2026-12-26';
    if(reopening){
      const note=t<'2026-12-26'?'Closed today · '+date(t):'Reopening planned · Dec 26, 2026';
      const alert=t<'2026-12-26'?'Reopening planned for Dec 26.':'Reopening planned today; grooming and open loops not yet confirmed.';
      return '<small>Nordic trail report</small><strong>'+note+'</strong><span class="winter-alert">'+alert+' (Dec 23 trail bulletin.)</span>'+checkedNote+'<a href="https://www.nordicskiracer.com/trail-reports.php">Dec 23 trail bulletin →</a><span>Confirm the latest groomed loops and classic tracks before heading out.</span><a href="'+esc(href)+'">Trail information →</a>';
    }
    if(id==='forbush'&&(r?.forDate||r?.kind==='partial-loop'||r?.kind==='open-distance')){
      const recent=r.forDate?t<=r.forDate:age(r.date)>=0&&age(r.date)<=1;
      let headline=recent?esc(r.headline):'Check current trail access';
      if(r.forDate){
        const expiry=r.kind==='terrain-plan'?' terrain plan expired':' snowmaking notice expired';
        headline=date(r.forDate)+(recent?' · '+headline:expiry+' · check current trail access');
      }
      const label=r.kind==='open-distance'?'Scheduled hours · trails and ski shop':'Scheduled hours';
      const hours=r.hoursPlan&&t>=r.hoursPlan.from&&t<=r.hoursPlan.through?'<span>'+label+' · '+esc(r.hoursPlan.hours)+' ET through '+date(r.hoursPlan.through)+' (verify current operations)</span>':'';
      return '<small>Nordic trail bulletin · '+date(r.date)+'</small><strong>'+headline+'</strong>'+(recent&&r.details?'<span>'+esc(r.details)+'</span>':'')+hours+checkedNote+'<a href="https://www.nordicskiracer.com/trail-reports.php">Latest trail bulletin →</a><span>Verify grooming and open loops before skiing.</span><a href="'+esc(href)+'">Trail information →</a>';
    }
    const rain=id==='forbush'&&r?.date==='2026-12-19'&&t>='2026-12-19'&&t<='2026-12-23';
    const note=rain&&t>='2026-12-23'?'Reopening not yet confirmed':r&&age(r.date)>=0&&age(r.date)<=7&&(['xchq','forbush'].includes(id)||r.xcClosed)?date(r.date)+' · '+(['xchq','forbush'].includes(id)?esc(r.headline):'Nordic trails reported closed'):'Grooming date unconfirmed';
    const alert=rain?'<span class="winter-alert">'+(t<'2026-12-23'?'Planned rain closure · Wed, Dec 23.':'Scheduled closed today · rain.')+' Reopening after rain not confirmed.</span><a href="https://www.skimichigan.org/?p=21464">Dec 19 club bulletin (republished) →</a>':'';
    return '<small>Nordic trail report</small><strong>'+note+'</strong>'+alert+(r?.details&&age(r.date)>=0&&age(r.date)<=1?'<span>'+esc(r.details)+'</span>':'')+checkedNote+(r?.source==='nordic-bulletin'?'<a href="https://www.nordicskiracer.com/trail-reports.php">Operator trail bulletin →</a>':'')+'<span>Confirm the latest trail grooming and classic tracks before heading out.</span><a href="'+esc(href)+'">Trail information →</a>';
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
      if($('report-xchq'))$('report-xchq').innerHTML=nordic('xchq','https://www.crosscountryski.com/');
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
      const r=await fetch('/api/reports?group='+group+(group==='ski'?'&v=20270101-north':group==='sled'?'&v=20261231-north':''),{signal:AbortSignal.timeout(12000)});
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

