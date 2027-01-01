'use strict';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  let m={};
  try{m=event.data.json()}catch{}
  const stale=!(m?.expires>Date.now());
  const url=new URL('/worth-getting-up.html',self.location.origin);
  if(m?.type==='aurora'&&/^[a-z]+$/.test(m.town))url.searchParams.set('town',m.town);
  if(m?.type==='freighters')url.searchParams.set('town',m.town==='sault'?'sault':'marquette');
  url.hash=m?.type==='freighters'?'freighters':m?.type==='aurora'?'aurora':'notifications';
  event.waitUntil(self.registration.showNotification(stale?'906 · Recheck conditions':m.title,{
    body:stale?'This alert has expired. Open the planner for a fresh check.':m.body,
    icon:'/watch-icon.png',tag:'906-'+(m?.id||'planner'),data:{url:url.href,receipt:m?.type==='test'?null:m?.receipt}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL(e.notification.data.url);
  if(url.origin!==self.location.origin||url.pathname!=='/worth-getting-up.html')return;
  // Open immediately, even when the tap counter is offline. Never put a receipt in a URL.
  const opening=self.clients.openWindow(url.href);
  const receipt=e.notification.data.receipt;
  const record=async()=>{
    if(!/^[A-Za-z0-9_-]{32}$/.test(receipt))return;
    for(let i=0;i<2;i++){
      try{
        const r=await fetch('/api/watch',{method:'POST',credentials:'omit',mode:'same-origin',
          headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'tap',receipt}),
          signal:AbortSignal.timeout(5000)});
        if(r.ok||r.status<500)return;
      }catch{}
    }
  };
  e.waitUntil(Promise.allSettled([opening,record()]));
});
