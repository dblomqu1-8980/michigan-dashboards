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
  const key=()=>ship()?'marquette':town.value;
  let data,request,choice,download,feedback;
  const measure=(event,detail)=>{if(/^(www\.)?906dashboard\.com$/.test(location.hostname))
    window.gtag?.('event',event,{outing:ship()?'ship':'aurora',...detail})};
  const setting=()=>ship()?'906.photo.drive':'906.aurora.drive';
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
  function photos(opts,now){
    const choices=viewingPlan(data,opts,now);
    if(!choices.some(w=>w.at===choice)){choice=choices[0].at;id('eta').value=''}
    if(id('light').options[0]?.value!==String(choices[0].at)){
      id('light').replaceChildren(...choices.map(w=>new Option(w.title+' · '+day(w.at,zone)+' · '+clock(w.at,zone),w.at)));
    }
    id('light').value=choice;
    const w=choices.find(x=>x.at===choice);
    id('etaDay').textContent=day(w.at,zone);
    const light=clock(w.start,zone)+' – '+clock(w.end,zone);
    id('context').textContent='Upper Harbor Ore Dock · Marquette · Eastern time';
    for(const v of choices)slot(v.title+' · '+day(v.at,zone)+' · '+clock(v.at,zone),pct(v.cloud),v===w);
    const eta=id('eta').value;
    let target=w.start,finish=w.end;
    if(eta){
      const [h,m]=eta.split(':').map(Number);
      // The reference and ETA share a local date. Convert with the offset at the selected sun event.
      const local=fmt(w.at,zone,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).split(':').map(Number);
      target=Math.floor(w.at/minute)*minute+(60*(h-local[0])+m-local[1])*minute;
      if(target<w.start||target>w.end){
        tell('Outside the photo window','Your ship ETA misses the '+light+' light window on '+day(w.at,zone)+'. Try another window or check harbor cameras.');return;
      }
      finish=target+10*minute;
    }
    if(eta?target<w.ready:w.end-Math.max(w.start,w.ready)<10*minute){
      tell('Try a later window',eta?'You would miss the arrival after driving and setup.':'Less than ten minutes of photo light remain after your trip.');return;
    }
    const leave=target-(opts.drive+5)*minute;
    tell(leave<=now?'Photo light within reach':'Leave by '+time(leave,zone),
      day(w.at,zone)+' · '+light+' ET. '+(eta?'Your ETA fits. Verify the ship position before leaving.':'Light only. Check for a ship or enter an arrival time below.')+
      (w.cloud==null?' Cloud forecast unavailable.':w.cloud>75?' Heavy cloud may mute the light.':''));
    reminder(leave,finish,'Marquette ore dock',now);
  }
  function render(){
    const opts={ship:ship(),drive:+id('drive').value,cloud:+id('cloud').value,kp:+id('kp').value};
    const now=Date.now();
    id('minutes').textContent=opts.drive+' min';id('percent').textContent=opts.cloud+'%';
    id('windows').replaceChildren();id('calendar').hidden=id('calendarHelp').hidden=true;
    if(download){URL.revokeObjectURL(download);download=null}
    for(const k of ['info','stamp','context'])id(k).textContent='';
    if(!data||data.key!==key()||Math.abs(data.checked-now)>15*minute){
      tell(request?'Checking the forecast…':'Forecast unavailable',request?'':'Try again or check the source links below.');
      id('yes').disabled=id('no').disabled=true;
      return;
    }
    if(opts.ship){
      id('info').textContent='Cloud cover is the forecast at sunrise or sunset. The ship time is your estimate for the date selected.';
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
    const s=ship(),place=s?'Marquette':town.selectedOptions[0].text;
    id('aurora').setAttribute('aria-pressed',String(!s));id('ships').setAttribute('aria-pressed',String(s));
    id('skyOptions').hidden=id('auroraLinks').hidden=s;
    id('shipOptions').hidden=id('shipLinks').hidden=!s;
    id('where').textContent=s?'Marquette · Upper Harbor':place+' · Northern lights';
    id('destination').textContent=s?'Drive to Marquette’s Upper Harbor. This outing uses Marquette regardless of your saved town.':'Viewing near '+place+'. Change towns in the navigation bar.';
    id('windowTitle').textContent=s?'Sunrise & sunset':'Overnight outlook';
    id('localWx').href='/weather.html?town='+key()+'#alerts';
    id('localWx').textContent=place+' weather';
    restore();feedback=null;load();
  }
  function mode(hash){
    history.replaceState(null,'',location.pathname+location.search+hash);change();measure('viewing_mode');
  }
  id('aurora').onclick=()=>mode('#aurora');id('ships').onclick=()=>mode('#freighters');
  id('reset').onclick=()=>{restore(true);choice=null;id('eta').value='';render()};
  id('refresh').onclick=load;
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
    if(document.hidden||request)return;
    if(!data||Date.now()-data.checked>6*minute)load();else render();
  }
  setInterval(tick,60000);
  document.addEventListener('visibilitychange',tick);
  addEventListener('hashchange',change);
  change();
})();
