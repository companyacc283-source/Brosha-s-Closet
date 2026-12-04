/* Brosha Admin - shows a notification when a new order arrives */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(x){d={body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'নতুন অর্ডার',{
    body:d.body||'',icon:d.icon||undefined,badge:d.icon||undefined,
    tag:d.tag||'order',renotify:true,vibrate:[250,120,250,120,250],
    data:{url:d.url||'/#admin'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const u=(e.notification.data&&e.notification.data.url)||'/#admin';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const c of list){if(c.url.startsWith(self.location.origin)&&'focus' in c){return c.focus().then(()=>{try{c.postMessage({go:u})}catch(x){}})}}
    return self.clients.openWindow(u);
  }));
});
