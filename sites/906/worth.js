(() => {
  'use strict';
  const id=s=>document.getElementById(s);
  const town=document.querySelector('.topbar select');
  const zone='America/Detroit',minute=60000;
  const fmt=(t,z,opts)=>new Date(t).toLocaleString('en-US',{timeZone:z,...opts});
  const clock=(t,z)=>fmt(t,z,{hour:'numeric',minute:'2-digit'});
  const day=(t,z)=>fmt(t,z,{weekday:'short',month:'short',day:'numeric'});
  const time=(t,z)=>fmt(t,z,{weekday:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const pct=v=>v==null?'Clouds unknown':v+'% cloud';
  const ship=()=>location.hash==='#freighters';
  const soo=()=>town.value==='sault';
  const port=()=>soo()?'sault':'marquette';
  const key=()=>ship()?port():town.value;
  let data,request,choice,download,feedback;
  const measure=(event,detail)=>{if(/^(www\.)?906dashboard\.com$/.test(location.hostname))
    window.gtag?.('event',event,{outing:ship()?'ship':'aurora',...detail})};
  const setting=()=>ship()?(soo()?'906.sault.drive':'906.photo.drive'):'906.aurora.drive';
  function pref(name,v){
    try{
      if(v===undefined)return localStorage.getItem(name);
      localStorage.setItem(name,v);
    }catch{id('storage').textContent='Settings only last while this page is open.'}
  }
  function restore(reset=false){
    for(const [el,k,def] of [['drive',setting(),15],['cloud','906.cloud',55],['kp','906.kp',5]]){
      id(el).value=reset?def:pref(k)??def;
      if(!id(el).value)id(el).value=def;
      if(reset&&(!ship()||el==='drive'))pref(k,def);
    }
  }
  function tell(title,why){
    id('call').textContent=title;
    id('why').textContent=why;
  }
  function slot(left,right,best){
    const line=document.createElement('div');
    line.className='slot'+(best?' best':'');
    const b=document.createElement('b'),s=document.createElement('span');
    b.textContent=left;s.textContent=right;line.append(b,s);id('windows').append(line);
  }
  function reminder(leave,end,name,now){
    if(leave<now+minute)return;
    const iso=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
    const url='https://906dashboard.com/worth-getting-up.html?town='+data.key+(ship()?'#freighters':'');
    const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//906 Dashboard//Viewing//EN','BEGIN:VEVENT',
      'UID:'+iso(leave)+'-'+data.key+'-'+(ship()?'ship':'sky')+'@906dashboard.com','DTSTAMP:'+iso(now),
      'DTSTART:'+iso(leave),'DTEND:'+iso(end),'SUMMARY:Check conditions - '+name,'URL:'+url,
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Recheck the 906 forecast','TRIGGER:-PT5M','END:VALARM','END:VEVENT','END:VCALENDAR',''];
    download=URL.createObjectURL(new Blob([rows.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
    id('calendar').href=download;id('calendar').hidden=id('calendarHelp').hidden=false;
  }
  function aurora(opts,now){
    const {windows,best,peak,dark,dawn,covered,ready}=viewingPlan(data,opts,now),z=data.zone;
    id('context').textContent=time(dark,z)+' to '+time(dawn,z)+' · '+(peak===null?'Kp unavailable':'Peak Kp '+peak.toFixed(1));
    if(best){
      const leave=best.start-(opts.drive+5)*minute;
      tell(leave>now?'Leave by '+time(leave,z):'A window is within reach',
        'Aim for '+time(Math.max(ready,best.start),z)+' through '+time(best.end,z)+'. Forecast Kp '+best.kp.toFixed(1)+', with up to '+best.cloud+'% cloud cover. Check the northern sky first.');
      reminder(leave,best.end,'Aurora in '+data.name,now);
    }else if(!covered){
      tell('Check conditions first','Some forecast hours are missing. Check NOAA and the local sky before making the drive.');
    }else if(peak<opts.kp){
      tell('Sleep in','Forecast activity peaks at Kp '+peak.toFixed(1)+', below your Kp '+opts.kp+' minimum. Check again if conditions change.');
    }else if(!windows.some(w=>w.ok)){
      tell('Clouds may get in the way','The stronger Kp periods overlap cloud cover above your '+opts.cloud+'% limit.');
    }else tell('Too little time left','After driving and setup, no matching window has ten minutes left.');
    for(const w of windows){
      slot((best===w?'Best · ':'')+time(w.start,z)+' – '+time(w.end,z),
        'Kp '+w.kp.toFixed(1)+' · '+(w.cloud===w.low?'':w.low+'–')+pct(w.cloud),best===w);
    }
    id('info').textContent=(covered?'':'Only periods with both forecasts are shown. ')+
      'We check from an hour after sunset to an hour before sunrise. We favor stronger Kp, then clearer skies, with at least 10 minutes left after arrival.';
  }
  // Ship reports refresh independently of the town weather and never block the aurora view.
  let fleet,tracking,lastPoll=0;
  const fresh=(v,now)=>now-v.at<=15*minute;
  const fits=(v,w)=>v.eta>=w.start&&v.eta<=w.end;
  async function poll(force=false){
    if(!ship()||tracking||(!force&&Date.now()-lastPoll<2*minute))return;
    const controller=new AbortController();
    tracking=controller;lastPoll=Date.now();
    const timer=setTimeout(()=>controller.abort(),9500);
    try{
      const r=await fetch('/api/freighters',{signal:controller.signal});
      if(!r.ok)throw Error();
      const report=await r.json(),d=soo()?report.sault:report;
      if(!Array.isArray(d?.ships)||!Number.isFinite(d.checked))throw Error();
      fleet=d;
    }catch{fleet=null}
    finally{
      clearTimeout(timer);tracking=null;
      if(ship())render();
    }
  }
  function showFleet(now,choices){
    const box=id('vessels'),status=id('aisStatus'),coverage=id('aisCoverage');
    box.replaceChildren();
    const active=fleet&&fleet.available&&Math.abs(now-fleet.checked)<=5*minute;
    if(!active){
      status.textContent=tracking?'Checking AIS…':'AIS unavailable';
      coverage.textContent=tracking?'Looking for recent position reports.':'Tracking is temporarily unavailable. Check the vessel map or port arrivals.';
      return [];
    }
    const ships=fleet.ships.filter(v=>now>=v.at-minute&&now-v.at<=(soo()?15:90)*minute);
    status.textContent=(fleet.available<fleet.total?'Partial coverage · ':'AIS · ')+clock(fleet.checked,zone)+' ET';
    const local=!fleet.localOK?'Local feed unavailable.':!fleet.localAt||now-fleet.localAt>15*minute?
      'No recent local signal. Ships may still be present.':soo()?'Recent signals near the Soo Locks.':'Recent signals near Marquette.';
    coverage.textContent=local+(soo()?' Approach times are estimates. Lock delays can change them.':'')+' Checking every 2 min while open. Times are Eastern.';
    if(!ships.length){
      const msg=document.createElement('p');
      msg.textContent=soo()?'No recent cargo ship reports near or approaching the Soo Locks.':'No recent reports of cargo ships near the dock or bound for Marquette.';
      box.append(msg);
    }
    for(const v of ships){
      const row=document.createElement('div');row.className='vessel';
      function column(title,detail,style=''){
        const col=document.createElement('div'),b=document.createElement('b'),sub=document.createElement('small');
        b.textContent=title;b.className=style;sub.textContent=detail;col.append(b,sub);row.append(col);
      }
      const age=Math.max(0,Math.floor((now-v.at)/minute));
      const near=soo()?(v.near?'Near locks':v.direction):v.near?'Near ore dock':v.declared?'Marquette destination':'Near harbor';
      column(v.name,near+' · '+(age?age+' min ago':'Just now'));
      column(soo()?v.area:'Last near '+v.area,(v.nm<1?'Under 1':Math.round(v.nm*1.15078))+(soo()?' mi from locks':' mi from dock')+(v.speed==null?'':' · '+v.speed+' kn'));
      const match=choices.find(w=>fits(v,w));
      const eta=v.eta>now?v.eta:null;
      const title=eta?(v.method==='crew'?'Port ETA ':'Est. approach ')+time(eta,zone):v.near?(soo()?'Lock area':'Dock area'):'No reliable ETA';
      const detail=!choices.length?'Photo windows unavailable':!fresh(v,now)?'Older position · Recheck first':!eta?'Last seen '+clock(v.at,zone):
        !v.eligible?'Course unverified':match?match.title+' photo window':'Outside photo windows';
      column(title,detail,'arrival');
      box.append(row);
    }
    return ships;
  }
  function photos(opts,now){
    const choices=viewingPlan(data,opts,now),ships=showFleet(now,choices);
    const viable=ships.filter(v=>v.eligible&&fresh(v,now)&&v.eta>now);
    if(choice&&!choices.some(w=>w.at===choice)){choice=null;id('eta').value=''}
    if(id('light').options[1]?.value!==String(choices[0].at)){
      id('light').replaceChildren(new Option('Automatic · Best match','0'),
        ...choices.map(w=>new Option(w.title+' · '+day(w.at,zone)+' · '+clock(w.at,zone),w.at)));
    }
    id('light').value=choice||0;
    const manual=id('manual').open?id('eta').value:'';
    const selected=choices.find(w=>w.at===choice);
    const options=selected?[selected]:choices;
    const match=viable.find(v=>options.some(w=>fits(v,w)&&v.eta>=w.ready));
    const w=selected||(!id('manual').open&&match&&choices.find(w=>fits(match,w)))||choices[0];
    id('etaDay').textContent=day(w.at,zone);
    id('context').textContent=soo()?'Soo Locks · Sault Ste. Marie · Eastern time':'Upper Harbor Ore Dock · Marquette · Eastern time';
    for(const v of choices){
      const arrival=viable.find(s=>fits(s,v));
      slot(v.title+' · '+day(v.at,zone)+' · '+clock(v.at,zone),
        (arrival?arrival.name+' · ':'')+pct(v.cloud),v===w);
    }
    let target,name;
    if(manual){
      const [h,m]=manual.split(':').map(Number);
      const local=fmt(w.at,zone,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).split(':').map(Number);
      target=Math.floor(w.at/minute)*minute+(60*(h-local[0])+m-local[1])*minute;
      if(target<w.start||target>w.end){
        tell('Outside the photo window','Your ship ETA misses the '+clock(w.start,zone)+' – '+clock(w.end,zone)+' ET window on '+day(w.at,zone)+'.');return;
      }
      if(target<w.ready){tell('Try a later window','You would miss the arrival after driving and setup.');return}
      name='Manual entry';
    }else if(id('manual').open){
      tell('Enter your arrival time','Close the manual ETA section to return to automatic recommendations.');return;
    }else if(match){
      target=match.eta;name=match.name+(soo()?' · '+match.direction:'');
    }else{
      const dock=ships.find(s=>s.near&&fresh(s,now));
      const late=viable.find(v=>options.some(o=>fits(v,o)));
      const pending=ships.find(v=>v.declared&&!v.near);
      if(soo()&&viable.length){
        const next=viable[0];
        tell(next.name,next.direction+' · Estimated approach to the Soo Locks around '+time(next.eta,zone)+'. '+
          (late?'Too little time to drive and set up for this photo window.':'Outside '+(selected?'your selected photo window.':'the next sunrise and sunset windows.')));
      }else if(soo()&&dock)tell('Freighter near the locks',dock.name+' was near the Soo Locks at '+clock(dock.at,zone)+' ET. Check the river cameras for its current position.');
      else if(dock)tell('Freighter near the dock',dock.name+' was reported near the ore dock at '+clock(dock.at,zone)+' ET. Check the camera before driving. Departure time unknown.');
      else if(late)tell('Too late for this arrival',late.name+' is expected around '+time(late.eta,zone)+', before you could set up.');
      else if(viable.length)tell('No photo window match',viable[0].name+' has an estimated arrival of '+time(viable[0].eta,zone)+', outside '+(selected?'your selected window.':'the next sunrise and sunset windows.'));
      else if(pending)tell('Wait for a fresh report',pending.name+' lists Marquette. '+(pending.eta>now?(pending.method==='crew'?'Reported port ETA is ':'Estimated approach is ')+time(pending.eta,zone)+'. ':'')+'Check again before making the drive.');
      else if(!fleet?.available||Math.abs(now-fleet.checked)>5*minute)tell(tracking?'Checking freighters…':'Tracking unavailable',soo()?'Check the Soo Locks map and river cameras below.':'Check the vessel map for Marquette arrivals.');
      else if(soo())tell('No clear approach yet','No fresh position shows a freighter approaching the Soo Locks. Check the map for gaps in coverage.');
      else tell('No clear arrival yet','No recent ship report supports a departure time. Check the map for gaps in coverage.');
      return;
    }
    const leave=target-(opts.drive+5)*minute;
    tell(leave<=now?'Leave now':'Leave by '+time(leave,zone),
      name+' · '+(manual?'Your ETA':match.method==='crew'?'Port ETA':'Estimated approach')+' '+time(target,zone)+'. '+w.title+' at '+clock(w.at,zone)+'. '+
      (w.cloud==null?'Cloud forecast unavailable.':w.cloud>75?'Heavy cloud may mute the light.':'Recheck the ship before leaving.'));
    reminder(leave,target+10*minute,soo()?'Soo Locks':'Marquette ore dock',now);
  }
  function render(){
    const opts={ship:ship(),drive:+id('drive').value,cloud:+id('cloud').value,kp:+id('kp').value};
    const now=Date.now();
    id('minutes').textContent=opts.drive+' min';id('percent').textContent=opts.cloud+'%';
    id('windows').replaceChildren();id('calendar').hidden=id('calendarHelp').hidden=true;
    if(download){URL.revokeObjectURL(download);download=null}
    for(const k of ['info','stamp','context'])id(k).textContent='';
    if(!data||data.key!==key()||Math.abs(data.checked-now)>15*minute){
      if(opts.ship)showFleet(now,[]);
      tell(request?'Checking the forecast…':'Forecast unavailable',request?'':'Try again or check the source links below.');
      id('yes').disabled=id('no').disabled=true;
      return;
    }
    if(opts.ship){
      id('info').textContent='Photo windows extend 30 minutes either side of sunrise or sunset. '+(soo()?'Approach times exclude waits for a lock.':'A port ETA can differ from the time a ship reaches the ore dock.');
      photos(opts,now);
    }else aurora(opts,now);
    id('stamp').textContent='Checked '+time(data.checked,data.zone)+' · '+(opts.ship?'':'NOAA Kp outlook · ')+
      (data.clouds?'NWS clouds updated '+time(data.clouds.updated,data.zone):'NWS clouds unavailable');
    const label=(opts.ship?'photo':'sky')+id('call').textContent;
    const voted=feedback===label;
    id('yes').disabled=id('no').disabled=voted;
    id('thanks').textContent=voted?'Thanks for rating this call.':'Help us fine-tune the planner.';
  }
  async function load(){
    request?.abort();
    const controller=new AbortController();request=controller;
    const k=key(),timer=setTimeout(()=>controller.abort(),11000);
    id('refresh').disabled=true;
    render();
    try{
      const r=await fetch('/api/viewing?town='+encodeURIComponent(k),{signal:controller.signal});
      if(!r.ok)throw Error();
      const d=await r.json();
      if(request===controller)data=d;
    }catch{if(request===controller)data=null}
    finally{
      clearTimeout(timer);
      if(request===controller){request=null;id('refresh').disabled=false;render()}
    }
  }
  function change(){
    const s=ship(),place=s?(soo()?'Sault Ste. Marie':'Marquette'):town.selectedOptions[0].text;
    id('aurora').setAttribute('aria-pressed',String(!s));id('ships').setAttribute('aria-pressed',String(s));
    id('skyOptions').hidden=id('auroraLinks').hidden=s;
    id('tracker').hidden=id('shipOptions').hidden=id('shipLinks').hidden=!s;
    for(const el of document.querySelectorAll('[data-port]'))el.hidden=el.dataset.port!==port();
    id('portTitle').textContent=soo()?'Soo Locks freighters':'Marquette freighters';
    id('vesselMap').hash=soo()?'locks':'oredock';
    id('where').textContent=s?(soo()?'Sault Ste. Marie · Soo Locks':'Marquette · Upper Harbor'):place+' · Northern lights';
    id('destination').textContent=s?(soo()?'Drive to the Soo Locks in Sault Ste. Marie.':town.value==='marquette'?'Drive to Marquette’s Upper Harbor.':
      'Showing Marquette’s Upper Harbor. Select Sault Ste. Marie above for the Soo Locks.'): 'Viewing near '+place+'. Change towns in the navigation bar.';
    id('windowTitle').textContent=s?'Sunrise & sunset':'Overnight outlook';
    id('localWx').href='/weather.html?town='+key()+'#alerts';
    id('localWx').textContent=place+' weather';
    restore();feedback=null;poll();load();
  }
  function mode(hash){
    history.replaceState(null,'',location.pathname+location.search+hash);change();measure('viewing_mode');
  }
  id('aurora').onclick=()=>mode('#aurora');id('ships').onclick=()=>mode('#freighters');
  id('reset').onclick=()=>{restore(true);choice=null;id('manual').open=false;id('eta').value='';render()};
  id('refresh').onclick=()=>{poll(true);load()};
  id('manual').ontoggle=()=>{if(!id('manual').open)id('eta').value='';render()};
  for(const el of ['drive','cloud','kp','eta','light']){
    id(el).oninput=()=>{
      if(el==='light'){choice=+id(el).value;id('eta').value=''}
      if(['drive','cloud','kp'].includes(el))pref(el==='drive'?setting():'906.'+el,id(el).value);
      render();
    };
  }
  for(const vote of ['yes','no'])id(vote).onclick=()=>{
    feedback=(ship()?'photo':'sky')+id('call').textContent;
    measure('viewing_feedback',{useful:vote});render();
  };
  id('calendar').onclick=()=>measure('viewing_calendar');
  function tick(){
    if(document.hidden)return;
    poll();
    if(request)return;
    if(!data||Date.now()-data.checked>6*minute)load();else render();
  }
  setInterval(tick,60000);
  document.addEventListener('visibilitychange',tick);
  addEventListener('hashchange',change);
  change();
})();
