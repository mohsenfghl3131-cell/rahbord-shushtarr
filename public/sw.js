const CACHE="rahbord-shell-v5";
const CORE=["/offline.html","/icon.svg","/manifest.webmanifest","/rahbord-icon-192.png","/app-icon.svg"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("rahbord-shell-")&&key!==CACHE).map(key=>caches.delete(key)))));self.clients.claim()});
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  // Never cache API responses: dashboards and permissions must always use fresh server data.
  if(url.pathname.startsWith("/api/"))return;
  if(req.mode==="navigate"){
    event.respondWith(fetch(req).catch(async()=>await caches.match("/offline.html")));
    return;
  }
  event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{
    if(response.ok&&response.type==="basic"){
      const copy=response.clone();
      caches.open(CACHE).then(cache=>cache.put(req,copy));
    }
    return response;
  })));
});
