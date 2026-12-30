/* THE CROW · service worker: carga rápida, funciona sin señal y muestra avisos */
const V="crow-v7-3";
const CORE=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png"];
const EXT=/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com)\//;
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
const r=e.request;if(r.method!=="GET")return;
const u=new URL(r.url);
/* la base de datos y el inicio de sesión van siempre directo a la red */
if(u.origin!==location.origin&&!EXT.test(r.url))return;
const nav=r.mode==="navigate",key=nav?new Request("index.html"):r;
e.respondWith(caches.open(V).then(async c=>{
const hit=await c.match(key);
const red=fetch(r).then(async res=>{
if(res&&(res.ok||res.type==="opaque")){
if(nav&&hit){const a=hit.headers.get("etag")||hit.headers.get("last-modified"),b=res.headers.get("etag")||res.headers.get("last-modified");if(a&&b&&a!==b)(await self.clients.matchAll()).forEach(x=>x.postMessage("nuevo"))}
c.put(key,res.clone())}
return res}).catch(()=>hit||(nav?c.match("index.html"):Response.error()));
return hit||red}))});
self.addEventListener("notificationclick",e=>{e.notification.close();
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l)if("focus"in c)return c.focus();return self.clients.openWindow("./#actividades")}))});
