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
    pine:['Pine Mountain','www.pinemountainresort.com/skiing/'],
    porkies:['Porcupine Mountains','www.michigan.gov/skitheporkies/the-mountain/trail-and-snow-report'],
    norway:['Norway Mountain','norwaymt.com/'],
    zion:['Mount Zion','www.gogebic.edu/community/mtzion.html']
  };
  const reviewed={
    marquette:{date:'2026-12-23',headline:'Closed for the day',closedToday:true,closedDates:['2026-12-23','2026-12-24','2026-12-25']},
    work:{date:'2026-12-24',runs:['Lower Ridge','Ridge','New Ridge','Contour','Lwr Contour Plaza','Chute','Upper Snowfield','Nastar',"Logan’s Run",'Skull Run','Upper Rocket','Rocket','East Rocket','Cliffs Ridge']},
    brule:{date:'2026-12-21',boardDate:'2026-12-23',headline:'8 of 17 trails reported open',liftHeadline:'3 of 11 lifts listed open',base:'36–60 in',trails:'Maple Syrup, Homestead, Bambi, Bunny, Sunrise, Otterslide, Log Jam and North Forty. Snowshoe and North Forty chairs, Bambi rope tow.',making:'Rapids, Hot Cider, Spillway, Big Bear, Whitewater and Gentle Ben'},
    snowriver:{date:'2026-12-23',headline:'5 of 53 primary trails listed',openingNote:'Alpenglow reported open at Jackson Creek Summit.',making:'Planned as conditions allow'},
    powderhorn:{date:'2026-12-22',headline:'0 of 47 trails listed open',liftHeadline:'0 of 9 lifts listed open',openingTarget:'2026-12-26'},
    abr:{date:'2026-12-23',headline:'Trails closed Dec 23 due to rain. Reopening unconfirmed.'},
    swedetown:{date:'2026-12-21',headline:'Skate lanes groomed on several loops. Watch for bare spots.',trails:'Len’s, Tiger, Valley, Greenstone, Powder House, Cedar, Birch and Tamarack. Classic tracks unconfirmed.'}
  };
  const mqHours={'2026-12-21':'1–8 p.m.','2026-12-22':'10 a.m.–8 p.m.','2026-12-23':'Closed','2026-12-24':'Closed','2026-12-25':'Closed','2026-12-26':'9 a.m.–9 p.m.','2026-12-27':'9 a.m.–5 p.m.','2026-12-28':'10 a.m.–8 p.m.','2026-12-29':'10 a.m.–8 p.m.','2026-12-30':'10 a.m.–8 p.m.','2026-12-31':'10 a.m.–8 p.m.','2027-01-01':'10 a.m.–9 p.m.','2027-01-02':'9 a.m.–9 p.m.','2027-01-03':'9 a.m.–5 p.m.'};
  const central=['snowriver','brule','norway','zion','pine','powderhorn','abr','wolverine'];
  const regional='https://www.uptravel.com/outdoors-recreation/winter-activities-sports/downhill-skiing-snowboarding/downhill-ski-report/';
  const hoursLinks={marquette:'https://www.marquettemountain.com/the-mountain/hours/',ripley:'https://www.mtu.edu/mont-ripley/contact/hours/',snowriver:'https://www.snowriver.com/mountain-info/hours-of-operation'};
  const today=id=>new Date().toLocaleDateString('en-CA',{timeZone:central.includes(id)?'America/Chicago':'America/Detroit'});
  const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const age=(d,id)=>(Date.parse(today(id))-Date.parse(d))/86400000;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const group=$('harvest-current')?'deer':$('closures')?'sled':'ski';
  let live={},checked='';
  function get(id){
    const r=live[id];
    if(id==='brule'&&!r&&new Date().getTime()>=Date.parse('2027-01-01T13:08:00Z')){
      return {date:'2026-12-28',bulletinThrough:'2026-12-30',boardDate:'2027-01-01',
        headline:'12 of 17 trails reported open',liftHeadline:'8 of 11 lifts listed open',
        base:'36–60 in',surface:'Power-tilled and groomed',making:'Whitewater, Spillway and the Rapids'};
    }
    const snapshot=id==='pine'&&new Date().getTime()>=Date.parse('2026-12-30T13:06:00Z')
      ?{date:'2026-12-29',headline:'Hematite chair and Bunny Hill tow reported open',trails:'Dec 29 hours were 9 a.m.–4 p.m. CT; confirm today’s terrain and hours.'}
      :id==='ripley'&&new Date().getTime()>=Date.parse('2026-12-28T13:06:00Z')
      ?{date:'2026-12-27',headline:'2 of 25 trails reported open',liftHeadline:'1 of 3 lifts reported open'}
      :id==='powderhorn'&&new Date().getTime()>=Date.parse('2026-12-26T13:06:00Z')
      ?{date:'2026-12-26',headline:'4 of 47 trails listed open',liftHeadline:'3 of 10 lifts listed open'}
      :reviewed[id];
    const old=snapshot?.date<=today(id)?snapshot:undefined;
    if(!r||old&&old.date>r.date)return old;
    if(old&&old.date===r.date&&old.boardDate&&!r.boardDate)return old;
    if(old&&old.date===r.date&&old.headline===r.headline&&!r.runs){
      const merged={...old,...Object.fromEntries(Object.entries(r).filter(([k,v])=>v!=null))};
      if(r.boardDate&&r.boardDate!==old.boardDate&&!r.trails)delete merged.trails;
      if(id==='snowriver'&&r.making==='Planned as conditions allow')merged.making=old.making;
      return merged;
    }
    return r;
  }
  function mqReportedOpen(r,t){
    return r?.date===t&&!r.closedToday&&!r.closedDates?.includes(t)&&/servic|open/i.test(r.headline)&&!/\b(?:no|none|not|closed|check|unconfirmed)\b/i.test(r.headline);
  }
  function schedule(id,t){
    if(id==='marquette'&&get(id)?.date===t&&get(id)?.hours)return get(id).hours;
    if(id==='marquette'&&mqHours[t]){
      const r=get(id);
      // A later, same-day operator report of terrain can supersede a reviewed closure.
      if(mqHours[t]==='Closed'&&mqReportedOpen(r,t))return '';
      return mqHours[t]==='Closed'?'Closed':mqHours[t]+' ET';
    }
    if(id==='brule'&&t>='2026-12-18'&&t<='2027-01-03')return '9 a.m.–4 p.m. CT';
    if(id==='snowriver'&&t>='2026-12-21'&&t<='2027-01-04')return (t>'2026-12-21'&&t<'2026-12-25'?'Jackson Creek Summit only':'Both mountains')+' · 9 a.m.–4 p.m. CT';
    if(id==='norway'&&t>='2026-12-21'&&t<='2027-01-03')return ['2026-12-22','2026-12-23','2026-12-25'].includes(t)?'Closed':t<'2027-01-02'?'10 a.m.–4 p.m. CT':'9 a.m.–4 p.m. CT';
    if(id==='zion'&&t>='2027-01-01'&&t<='2027-01-07'){
      const day=new Date(t+'T12:00:00Z').getUTCDay();
      return ['12–4 p.m. CT','Closed','2–8 p.m. CT','Closed','2–8 p.m. CT','2–8 p.m. CT','9 a.m.–4 p.m. CT'][day];
    }
    if(id==='ripley'&&t>='2026-12-20'&&t<='2027-01-03'){
      if(t<'2026-12-26')return 'Closed';
      if(t<='2026-12-27'||t>='2027-01-02')return '9 a.m.–5 p.m. ET';
      if(t==='2027-01-01')return '1–8 p.m. ET';
      return '';
    }
    return '';
  }
  function holidayNote(id,t){
    if(t<'2026-12-21')return '';
    if(id==='marquette'&&t>='2026-12-23'&&t<='2026-12-25'){
      const r=get(id);
      const dec24=t<='2026-12-24'&&!mqReportedOpen(r,'2026-12-24')?'Closed Dec 24 to protect the snow base. ':'';
      const dec25=!mqReportedOpen(r,'2026-12-25')?'Closed Dec 25. ':'';
      const dec26=r?.closedDates?.includes('2026-12-26')?'Closed Dec 26 per the operator.':'Dec 26 lifts scheduled for 9 a.m.–9 p.m. ET, weather permitting.';
      return dec24+dec25+dec26+(r?.date>'2026-12-23'?' Check latest resort report.':' (Dec 23 operator bulletin.)');
    }
    if(id==='snowriver'&&t<'2026-12-25')return 'Dec 22–24 · Only Jackson Creek Summit is scheduled. Black River Basin is scheduled to return Dec 25.';
    if(id==='ripley'&&t<'2026-12-26')return 'Closed through Dec 25. First scheduled lifts Dec 26 at 9 a.m. ET.';
    if(id==='ripley'&&t>='2026-12-28'&&t<='2026-12-31')return 'Dec 28–31 lift hours unconfirmed; Dec 25 operator bulletin said weekday hours TBD. Verify before driving.';
    if(id==='norway'&&t<='2026-12-25')return (t<='2026-12-23'?'Dec 22–23 · closed to protect the snow base. Dec 24 scheduled 10 a.m.–4 p.m. CT. ':'')+'Closed Dec 25. Skiing scheduled to resume Dec 26 at 10 a.m. CT.';
    if(id==='zion'&&t<='2027-01-01')return 'Opening target · Jan 1, 2027 (tentative; college schedule). Tubing scheduled Jan 11. Opening unconfirmed.';
    if(id==='zion'&&t>='2027-01-02'&&t<='2027-01-07')return 'College schedule lists Jan 4 and Jan 6 closed. Confirm actual opening and hours.';
    if(id==='pine'&&t>='2026-12-24'&&t<='2026-12-26')return 'Resort-announced opening day · Dec 26 (operator site, checked Dec 24). Check the resort for open runs and lifts.';
    if(id==='bohemia'&&t>='2026-12-30'&&t<='2027-01-03')return 'Not yet open per Dec 27 resort report. Dec 29 regional outlook projects opening after Jan 3, weather dependent; no confirmed date.';
    if(id==='bohemia'&&t>='2026-12-28'&&t<='2026-12-29')return 'Opening unconfirmed · resort reported Dec 27 that more natural snow is needed. Check the latest resort update.';
    if(id==='bohemia'&&t<='2026-12-27')return 'Opening target · Dec 29, weather permitting (U.P. Travel report, checked Dec 23). Check the resort for confirmation.';
    if(id==='powderhorn'&&t<='2026-12-26'&&get(id)?.openingTarget==='2026-12-26')return 'Opening scheduled · Dec 26 (Dec 22 groomers report). Terrain opening unconfirmed.';
    return '';
  }
  function status(id,full=false){
    const bulletin=get(id), t=today(id), hours=schedule(id,t);
    const work=id==='marquette'?get('work'):null;
    // Prefer the dated, validated terrain board to an older text bulletin.
    // A same-day explicit closure still takes precedence over board markings.
    const board=work&&Array.isArray(work.openTrails)&&Array.isArray(work.openLifts)&&
      work.date<=t&&(!bulletin||work.date>=bulletin.date)?work:null;
    const r=board?{date:board.date,headline:board.openTrails.length?board.openTrails.join(', '):'No trails marked open',
      liftHeadline:board.openLifts.length?board.openLifts.join(', ')+' marked open':'No lifts marked open',
      base:bulletin?.date===board.date?bulletin.base:null,trails:bulletin?.date===board.date?bulletin.trails:null}:bulletin;
    const reportDate=r?.boardDate||r?.bulletinThrough||r?.date;
    const present=r&&age(reportDate,id)>=0&&age(reportDate,id)<=1&&!(r.closedToday&&r.date!==t);
    const bits=[];
    const notice=holidayNote(id,t);
    const closed=hours==='Closed'||bulletin?.closedDates?.includes(t)||(bulletin?.closedToday&&bulletin.date===t);
    if(closed)bits.push('<span class="winter-alert is-closed">Closed for skiing · '+date(t)+'</span>');
    if(notice)bits.push('<span class="winter-alert">'+notice+'</span>');
    if(!closed&&present) {
      bits.push('<small>'+(board?'Operator terrain board · '+date(board.date):r.boardDate?'Operator terrain board · checked '+date(r.boardDate):'Resort report · '+date(reportDate))+'</small><strong>'+esc(r.headline)+'</strong>');
      if(r.liftHeadline)bits.push('<span>'+esc(r.liftHeadline)+'</span>');
      if(r.bulletinThrough)bits.push('<small>Resort bulletin through '+date(r.bulletinThrough)+'</small>');
      if(r.surface)bits.push('<span>'+esc(r.surface)+'</span>');
      if(board?.accessNotes?.length)bits.push('<span>'+esc(board.accessNotes.join(' · '))+'</span>');
      if(r.openingNote)bits.push('<span class="winter-alert">'+esc(r.openingNote)+'</span>');
      if(r.base)bits.push('<span>Resort base · '+esc(r.base)+'</span>');
      else if(board&&bulletin?.base&&age(bulletin.date,id)>=0&&age(bulletin.date,id)<=1)bits.push('<span>Resort base · '+esc(bulletin.base)+' · '+date(bulletin.date)+' report</span>');
      if((full||id==='pine')&&r.trails)bits.push('<span>'+esc(r.trails)+'</span>');
      if(r.making)bits.push('<span><b>Snowmaking'+(r.boardDate?' · '+date(r.bulletinThrough||r.date):'')+'</b> · '+esc(r.making)+'</span>');
    } else if(!closed) {
      bits.push('<small>'+(r?'Last report · '+date(r.bulletinThrough||r.date):'Operator information')+'</small><strong>'+(id==='bohemia'?'Natural snow only':'Check current operations')+'</strong>');
      if(full)bits.push('<span>'+(id==='bohemia'?'No snowmaking. Confirm the natural base and current opening with the mountain.':'Awaiting a fresh terrain report. Confirm lift and trail status with the operator.')+'</span>');
    }
    if(hours&&!closed)bits.push('<span>Scheduled · '+date(t)+' · '+hours+'</span>');
    const regionalSnow=['powderhorn','pine','zion','norway','ripley'].includes(id)&&t>='2026-12-21'&&t<='2026-12-24'&&!closed;
    if(regionalSnow)bits.push('<span>Snowmaking reported · U.P. Travel, checked Dec 23</span>');
    if(work?.runs?.length&&age(work.date,id)>=0&&age(work.date,id)<=1){
      bits.push('<span><b>Snowmaking · '+date(work.date)+'</b> · '+esc(work.runs.slice(0,full?24:3).join(', '))+(full||work.runs.length<=3?'':' and more')+'</span>');
    }
    if(full){
      if(id!=='bohemia'&&!r?.making&&!work&&present&&!closed&&!regionalSnow)bits.push('<span>Snowmaking details unavailable</span>');
      const verified=checked&&(board?live.work?.date===board.date:live[id]?.date===r?.date);
      if(id!=='bohemia')bits.push('<small>'+(verified?'Source checked '+checked+' · ':'')+'Confirm operations before driving. Snowmaking does not mean a run is open.</small>');
      if(id==='bohemia'&&t>='2026-12-30'&&t<='2027-01-03')bits.push('<a href="https://www.visitkeweenaw.com/outdoors/winter-activities/snowfall-trail-conditions/">Dec 29 regional outlook →</a>');
      if(id==='pine'&&present&&r.date==='2026-12-29')bits.push('<a href="https://www.skimichigan.com/ski-michigan-on-facebook/">Dec 29 resort bulletin (republished) →</a>');
      if((hours||notice)&&hoursLinks[id])bits.push('<a href="'+hoursLinks[id]+'">Operator schedule →</a>');
      if(regionalSnow||notice&&(['snowriver','norway'].includes(id)||id==='bohemia'&&t<'2026-12-28')||hours&&['snowriver','norway'].includes(id))bits.push('<a href="'+regional+'">U.P. Travel weekly ski report →</a>');
      bits.push('<a href="https://'+hills[id][1]+'" target="_blank" rel="noopener">Resort conditions &amp; hours →</a>');
    }
    return bits.join('');
  }
  function nordic(id,full=false){
    const r=get(id),t=today(id);
    // Dated operator announcements are not live terrain or grooming confirmations.
    if(id==='abr'&&new Date().getTime()>=Date.parse('2026-12-30T01:05:00Z')&&t<='2026-12-30'){
      return '<small>Grooming report · Dec 29, 2026 · 7:05 p.m. CT</small><strong>Firm, fast skate deck · limited classic tracks on dog-friendly trails</strong><span>Grooming paused to preserve the base; confirm conditions before skiing.</span>'+(full?'<a href="https://abrtrails.com/blog/tuesday-december-29-705-pm/">Dec 29 operator update →</a>':'');
    }
    if(id==='swedetown'&&new Date().getTime()>=Date.parse('2026-12-30T04:47:00Z')&&t==='2026-12-30'){
      return '<small>Club grooming report · Dec 29, 2026 · 11:47 p.m. ET</small><strong>Skate deck refreshed · thin base</strong><span>Best coverage: Valley, Cedar, Tamarack, Len’s and Tiger. Use caution on Pine Ridge and Mama Bear.</span>'+(full?'<a href="https://www.nordic-pulse.com/ski-areas/US/MI/Swedetown-Ski-Trails">Latest grooming board →</a>':'');
    }
    if(id==='abr'&&new Date().getTime()>=Date.parse('2026-12-29T13:06:00Z')&&t==='2026-12-29'){
      return '<small>Grooming report · Dec 28, 2026 · 6:55 p.m. CT</small><strong>Previously groomed skate trails · no new grooming planned Dec 29</strong><span>Grooming paused to protect the base; classic tracks still need more snow. Confirm trail availability before skiing.</span>'+(full?'<a href="https://abrtrails.com/blog/monday-december-28-655-pm/">Dec 28 operator update →</a>':'');
    }
    if(id==='swedetown'&&new Date().getTime()>=Date.parse('2026-12-29T13:06:00Z')&&t==='2026-12-29'){
      return '<small>Club grooming report · Dec 29, 2026 · 12:22 a.m. ET</small><strong>Skate decks refreshed · Valley classic track reset</strong><span>Thin spots remain, especially on Birch. Ski with caution.</span>'+(full?'<span>Club reported work on Valley, Cedar, Tamarack, Birch, Ed’s, Greenstone, Mama Bear, Baby Bear and Powderhouse; confirm individual trail access.</span><a href="https://www.nordic-pulse.com/ski-areas/US/MI/Swedetown-Ski-Trails">Latest grooming board →</a>':'');
    }
    if(id==='abr'&&new Date().getTime()>=Date.parse('2026-12-28T00:37:00Z')&&t<='2026-12-28'){
      return '<small>Grooming report · Dec 27, 2026 · 6:37 p.m. CT</small><strong>20–25 km groomed · no classic tracks on main system</strong>'+(full?'<span>The operator reported Sunday skating conditions and planned to regroom Monday morning; Monday grooming is not yet confirmed. Verify the latest report before skiing.</span><a href="https://abrtrails.com/blog/sunday-december-27-637-pm/">Dec 27 operator update →</a>':'');
    }
    if(id==='swedetown'&&new Date().getTime()>=Date.parse('2026-12-28T13:09:00Z')&&t==='2026-12-28'){
      return '<small>Grooming board · Dec 28, 2026</small><strong>4 trails groomed by 8:09 a.m. ET</strong>'+(full?'<span>Cedar, Birch, Tiger and Len’s. The Dec 27 club bulletin reported expanded skate grooming on Pine Ridge, Ed’s, Mama Bear, Baby Bear and a shortened Relentless; only 2–4 inches of snow in areas not recently groomed. Classic tracks on Valley, Cedar and Greenstone were thin, with some exposed grass. Grooming alone does not confirm that each trail is open or classic tracks have been reset.</span><a href="https://www.nordic-pulse.com/ski-areas/US/MI/Swedetown-Ski-Trails">Latest grooming board →</a>':'');
    }
    if(id==='abr'&&new Date().getTime()>=Date.parse('2026-12-26T22:41:00Z')&&t<='2026-12-27'){
      return '<small>Grooming report · Dec 26, 2026 · 4:41 p.m. CT</small><strong>Groomed skate deck held up well · classic tracks not set</strong>'+(full?'<span>Morning grooming produced good skating and untracked classic skiing, but coverage was insufficient to set classic tracks. The afternoon report said the skate deck held up throughout the day. Verify today’s grooming before heading out.</span><a href="https://abrtrails.com/blog/saturday-december-26-902-am/">Dec 26 morning grooming update →</a><a href="https://abrtrails.com/blog/saturday-december-26-441-pm/">Dec 26 afternoon operator update →</a>':'');
    }
    if(id==='swedetown'&&new Date().getTime()>=Date.parse('2026-12-27T13:06:00Z')&&t==='2026-12-27'){
      return '<small>Grooming board · Dec 27, 2026</small><strong>9 trails groomed by 8:06 a.m. ET</strong>'+(full?'<span>Mama Bear, Baby Bear, Greenstone, Valley, Powderhouse, Cedar, Birch, Tiger and Len’s. The Dec 26 club report cautioned about thin classic tracks and exposed grass, especially on Greenstone. Grooming does not establish whether all trails are open or tracks have been reset.</span><a href="https://www.nordic-pulse.com/ski-areas/US/MI/Swedetown-Ski-Trails">Latest grooming board →</a>':'');
    }
    if(id==='abr'&&new Date().getTime()>=Date.parse('2026-12-25T22:04:00Z')&&t<='2026-12-26'){
      return '<small>Grooming report · Dec 25, 2026 · 4:04 p.m. CT</small><strong>Skiers on ungroomed trails · grooming reassessment planned Dec 26</strong>'+(full?'<span>The operator reported visitors on ungroomed trails Christmas Day. The grooming crew planned to reassess conditions Saturday morning; fresh grooming is not confirmed.</span><a href="https://abrtrails.com/blog/friday-december-25-404-pm/">Dec 25 operator update →</a>':'');
    }
    if(id==='swedetown'&&new Date().getTime()>=Date.parse('2026-12-26T12:51:00Z')&&t==='2026-12-26'){
      return '<small>Grooming board · Dec 26, 2026</small><strong>12 trails groomed by 7:51 a.m. ET</strong>'+(full?'<span>Tiger, Valley, Len’s, Pine Ridge, Ed’s, Cedar, Greenstone, Powderhouse, Bruce’s Crossing, Woodland, Lotus and Birch. Check individual trail availability and classic tracks; grooming alone does not confirm reopening.</span><a href="https://nordic-pulse.com/ski-areas/US/MI/Swedetown-Ski-Trails">Latest grooming board →</a>':'');
    }
    if(id==='abr'&&new Date().getTime()>=Date.parse('2026-12-25T00:05:00Z')&&t<='2026-12-26'){
      const headline=t<'2026-12-26'?'Dec 25 reopening announced · rolled snow over ice, ungroomed':'Partial grooming hoped for Dec 26 · check current conditions';
      return '<small>Grooming report · Dec 24, 2026</small><strong>'+headline+'</strong>'+(full?'<span>Dec 24 evening bulletin: $5 day passes for non-passholders on Dec 25; partial grooming hoped for Saturday. Confirm actual trail availability before skiing.</span><a href="https://abrtrails.com/blog/thursday-december-24-605-pm/">Dec 24 operator update →</a>':'');
    }
    if(id==='swedetown'&&new Date().getTime()>=Date.parse('2026-12-25T13:07:00Z')&&t<='2026-12-26'){
      return '<small>Grooming board · Dec 25, 2026</small><strong>10 trails groomed by 8:07 a.m. ET</strong>'+(full?'<span>Valley, Tiger, Len’s, Cedar, Birch, Greenstone, Bruce’s Crossing, Powderhouse, Woodland and Lotus. Check individual trail availability and classic tracks; grooming alone does not confirm reopening.</span><a href="https://nordic-pulse.com/ski-areas/US/MI/Swedetown-Ski-Trails">Latest grooming board →</a>':'');
    }
    if(id==='abr'&&r&&age(r.date,id)>=0&&age(r.date,id)<=3){
      return '<small>Grooming report · '+date(r.date)+'</small><strong>'+esc(r.headline)+'</strong>'+(full?'<span>No grooming was reported Dec 23. Check the latest grooming report before skiing.</span>':'');
    }
    if(id==='swedetown'&&t>='2026-12-23'&&t<='2026-12-25'){
      return '<small>Club report · Dec 21, 2026</small><strong>'+(t==='2026-12-23'?'Closed today to protect snow base':'Reopening unconfirmed after Dec 23 closure')+'</strong>'+(full?'<span>Rain-related closure; check the club’s latest report before skiing.</span>':'');
    }
    if(!r||age(r.date,id)<0||age(r.date,id)>3)return full?'<small>Nordic trail report</small><strong>Grooming date unconfirmed</strong><span>Check the latest skate deck and classic track report before heading out.</span>':'';
    return '<small>Club report · '+date(r.date)+'</small><strong>'+esc(r.headline)+'</strong>'+(full&&r.trails?'<span>'+esc(r.trails)+'</span>':'');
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
      $('resort-report').innerHTML='<h2>'+esc(title)+'</h2>'+(hill?status(id,true):nordic(id,true)+'<a href="'+esc(href)+'">Trail information →</a>');
      for(const key of ['swedetown','abr'])if($('report-'+key))$('report-'+key).innerHTML=nordic(key);
      for(const key of Object.keys(hills)){
        const slot=$('report-'+key);
        if(slot)slot.innerHTML=status(key);
      }
    }
    const tile=id=>'<a class="winter-tile" href="/ski.html?area='+id+'"><b>'+hills[id][0]+' ↗</b>'+status(id)+'</a>';
    if($('winter-highlights'))$('winter-highlights').innerHTML='<div class="winter-heading"><h2>On the slopes</h2><a href="/ski.html">All ski areas →</a></div><div class="winter-grid">'+Object.keys(hills).slice(0,3).map(tile).join('')+'</div>';
    if($('ski-body'))$('ski-body').innerHTML='<div class="winter-grid">'+Object.keys(hills).map(tile).join('')+'</div>';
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
      const rows=layers.flat().filter(r=>r.use==='Snowmobile');
      const when=new Date(stamp).toLocaleString('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
      box.innerHTML='<p class="stamp">'+(layers.length===2?'DNR map checked ':'Partial DNR data · checked ')+esc(when)+'</p>'+
        (rows.map(r=>'<p><b>'+esc(r.trail)+' · '+esc(r.county)+' County · '+(r.status==='closed'?'Closure':r.status==='rerouted'?'Reroute':r.status==='caution'?'Verify':'Notice')+'</b><br>'+esc(r.comment)+'</p>').join('')||'<p>No records returned. This does not confirm open trails.</p>');
    }catch{
      box.textContent='Live map data unavailable. Check the DNR map and the dated notices above.';
    }
  }
  async function refresh(){
    if(document.hidden)return;
    if(group==='sled')refreshNotices();
    render();
    try{
      const r=await fetch('/api/reports?group='+group+(group==='ski'?'&v=20270101':''),{signal:AbortSignal.timeout(10000)});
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

