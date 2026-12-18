const VERSION='4.2.0';
const SHELL=`clipnest-shell-${VERSION}`;
const BRAND='clipnest-google-brand-icons-v2';
const SHELL_ASSETS=['./','./index.html','./manifest.json','./nova.css','./clipnest-paper-art.png','./icon-192.png','./icon-512.png','./icon-1024.png','./apple-touch-icon.png'];
const BASE=new URL(self.registration.scope);
const MAIN=new URL('./index.html',BASE);
const ASSET_URLS=new Set(SHELL_ASSETS.map(a=>new URL(a,BASE).href));
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(SHELL_ASSETS.map(a=>new Request(new URL(a,BASE),{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('clipnest-shell-')&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  // Preserve the brand icon cache across shell releases.
  if(url.hostname==='www.google.com' && url.pathname.startsWith('/s2/favicons')){
    e.respondWith((async()=>{
      const cache=await caches.open(BRAND);
      const hit=await cache.match(req);
      if(hit){e.waitUntil(fetch(req).then(r=>{if(r&&(r.ok||r.type==='opaque'))return cache.put(req,r.clone())}).catch(()=>{}));return hit}
      try{const r=await fetch(req);if(r&&(r.ok||r.type==='opaque'))await cache.put(req,r.clone());return r}catch{return new Response('',{status:504})}
    })());
    return;
  }
  if(req.mode==='navigate'){
    // A preview URL, another app, or an error response must not overwrite the offline live shell.
    if(url.origin!==BASE.origin||![BASE.pathname,MAIN.pathname].includes(url.pathname)||url.searchParams.has('preview'))return;
    e.respondWith((async()=>{
      const cache=await caches.open(SHELL);
      // Serve the matching cached shell; registration on load checks for updates.
      // The URL still retains the share query for consumeSharedUrl().
      const hit=await cache.match(MAIN.href);
      if(hit)return hit;
      try{return await fetch(req)}catch{return new Response('Offline',{status:503})}
    })());
    return;
  }
  if(ASSET_URLS.has(url.href)){
    e.respondWith((async()=>{
      const cache=await caches.open(SHELL);
      const hit=await cache.match(req);
      if(hit)return hit;
      const r=await fetch(req);
      if(r.ok)await cache.put(req,r.clone());
      return r;
    })());
  }
});
