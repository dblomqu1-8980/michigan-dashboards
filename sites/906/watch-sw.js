'use strict';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  let m={};
  try{m=event.data.json()}catch{}
  const stale=!(m?.expires>Date.now());
  const url=new URL('/worth-getting-up.html',self.location.origin);
  if(m?.type==='aurora'&&/^[a-z]+$/.test(m.town))url.searchParams.set('town',m.town);
  url.hash=m?.type==='freighters'?'freighters':m?.type==='aurora'?'aurora':'notifications';
  event.waitUntil(self.registration.showNotification(stale?'906 · Recheck conditions':m.title,{
    body:stale?'This alert has expired. Open the planner for a fresh check.':m.body,
    icon:'/watch-icon.png',tag:'906-'+(m?.id||'planner'),data:{url:url.href}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL(e.notification.data.url);
  if(url.origin!==self.location.origin||url.pathname!=='/worth-getting-up.html')return;
  e.waitUntil(self.clients.openWindow(url.href));
});
