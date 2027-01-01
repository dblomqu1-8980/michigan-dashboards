(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const panel=el('notifications'),form=el('watchForm'),result=el('watchResult');
  const town=document.querySelector('.topbar select');
  const apple=/iPhone|iPod|iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let registration,config,sub,busy=false,active=false;
  const value=id=>el(id).value,checked=id=>el(id).checked;
  const str=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  const mins=id=>{const [h,m]=value(id).split(':');return +h*60+(+m)};
  function reveal(){
    if(location.hash==='#notifications'){panel.open=true;panel.scrollIntoView({block:'start'})}
  }
  function choices(){
    for(const key of ['sky','ship','quiet']){
      const box=el(key+'Fields');
      box.hidden=!checked(key+'On');
      box.querySelectorAll('input,select').forEach(c=>c.disabled=box.hidden);
    }
  }
  function fill(p){
    el('skyTown').replaceChildren(...Array.from(town.options,o=>new Option(o.text,o.value)));
    const local=(k,n)=>{try{return localStorage.getItem('906.'+k)??n}catch{return n}};
    el('skyTown').value=p?.town??town.value;
    el('minKp').value=p?.kp??local('kp',5);
    el('maxCloud').value=p?.cloud??local('cloud',55);
    el('skyDrive').value=p?.skyDrive??local('aurora.drive',15);
    const savedPort=p?.shipPort??'marquette';
    el('shipPort').value=p?.ship?savedPort:town.value==='sault'?'sault':'marquette';
    const drives={marquette:local('photo.drive',15),sault:local('sault.drive',15)};
    if(p?.ship)drives[savedPort]=p.shipDrive;
    let current=value('shipPort');
    el('shipDrive').value=drives[current];
    el('shipPort').onchange=()=>{
      drives[current]=value('shipDrive');
      current=value('shipPort');
      el('shipDrive').value=drives[current];
    };
    el('skyOn').checked=!!p?.aurora;
    el('shipOn').checked=!!p?.ship;
    el('shipWhen').value=p?.photoOnly===false?'any':'photo';
    el('quietOn').checked=!!p?.quiet;
    el('quietFrom').value=str(p?.start??1320);
    el('quietTo').value=str(p?.end??360);
    el('quietZone').value=p?.zone??(Intl.DateTimeFormat().resolvedOptions().timeZone==='America/Chicago'?'America/Chicago':'America/Detroit');
    el('notice').value=p?.lead??10;choices();
  }
  function preferences(){
    return {aurora:checked('skyOn'),ship:checked('shipOn'),photoOnly:value('shipWhen')==='photo',quiet:checked('quietOn'),
      town:value('skyTown'),kp:+value('minKp'),cloud:+value('maxCloud'),skyDrive:+value('skyDrive'),
      shipPort:value('shipPort'),shipDrive:+value('shipDrive'),lead:+value('notice'),zone:value('quietZone'),start:mins('quietFrom'),end:mins('quietTo')};
  }
  function buttons(){
    el('watchState').textContent=active?'On':'Set up';
    el('watchSave').textContent=active?'Save changes':'Enable alerts';
    el('watchTest').hidden=el('watchStop').hidden=!active;
    form.querySelectorAll('button').forEach(b=>b.disabled=busy);
  }
  async function call(action,prefs){
    const r=await fetch('/api/watch',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,subscription:sub,prefs}),signal:AbortSignal.timeout(18000)});
    if(!r.ok)throw Error(String(r.status));
    return r.json();
  }
  async function act(action){
    if(busy)return;
    const p=preferences();
    if(action==='save'){
      if(!p.aurora&&!p.ship){result.textContent='Choose at least one type of alert.';return}
      if(p.quiet&&p.start===p.end){result.textContent='Choose different start and end times for quiet hours.';return}
    }
    busy=true;buttons();result.textContent='Working…';
    try{
      if(action==='save'){
        if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){
          result.textContent='Notifications are off. Allow notifications for 906 in your browser or device settings.';return;
        }
        if(!sub){
          const k=config.key.replace(/-/g,'+').replace(/_/g,'/');
          const applicationServerKey=Uint8Array.from(atob(k),c=>c.charCodeAt(0));
          sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
        }
        const saved=await call('save',p);
        active=true;fill(saved.prefs);
        result.textContent='Alerts saved on this device. Send a test to check delivery.';
      }else if(action==='test'){
        await call('test');
        result.textContent='Test accepted by your push service. Check Notification Center.';
      }else{
        await call('stop');
        active=false;
        try{await sub.unsubscribe()}catch{}
        sub=null;fill(null);result.textContent='Viewing alerts are off for this device.';
      }
    }catch(e){
      if(e.message==='410'||e.message==='404'){
        active=false;try{await sub?.unsubscribe()}catch{}sub=null;
        result.textContent='This subscription expired. Enable alerts again.';
      }else result.textContent=e.message==='429'?'Please wait a minute before trying again.':
        action==='test'?'The test could not be sent. Try again shortly.':
        action==='stop'?'Could not confirm removal. Try again or block notifications in device settings.':
        'Could not confirm your changes. Check notification permission and try again.';
    }finally{busy=false;buttons()}
  }
  async function setup(){
    const help=el('watchHelp');
    if(apple&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches){
      help.textContent='On iPhone or iPad, open this page in Safari, tap Share → Add to Home Screen and keep Open as Web App on if shown. Launch 906 Alerts from that icon to enable notifications.';return;
    }
    if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)){
      help.textContent='Push requires a supported browser. On iPhone or iPad, add this page to your Home Screen and open it from there.';return;
    }
    try{
      const r=await fetch('/api/watch',{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!r.ok)throw Error();
      config=await r.json();
      if(!config.ready||!config.key)throw Error();
      await navigator.serviceWorker.register('/watch-sw.js',{scope:'/worth-getting-up.html'});
      registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,fail)=>setTimeout(fail,12000))]);
      sub=await registration.pushManager.getSubscription();
      const p=sub?(await call('status')).prefs:null;
      active=!!p;fill(p);buttons();form.hidden=false;
      help.textContent=Notification.permission==='denied'?'Notifications are blocked. Allow 906 in device settings to resume delivery.':'';
      const at=config.monitor?.checked;
      el('lastCheck').textContent=at?'Last background check '+new Date(at).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'})+
        (Date.now()-at>900000?' · Checks delayed.':''):'Waiting for the first background check.';
    }catch{help.textContent='Alert setup is unavailable here. Open 906dashboard.com in your browser and try again.'}
  }
  form.addEventListener('change',()=>{choices();result.textContent='Save your choices to apply them.'});
  form.onsubmit=e=>{e.preventDefault();act('save')};
  el('watchStop').onclick=()=>act('stop');
  el('watchTest').onclick=()=>act('test');
  window.addEventListener('hashchange',reveal);reveal();setup();
})();
