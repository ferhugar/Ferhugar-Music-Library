const CACHE='fh-library-repository-cache-v24';
const ASSETS=['./','./?app=library','./index.html','./manifest.json','./manifest.json?v=8','./pwa.js','./pwa.js?v=4','./fh-icon-192.png','./fh-icon-512.png','./mp3-cover.js?v=1','./music-library-db.js?v=335','./music-library-ui.js?v=335','./brand-library.webp','./library-layout.js?v=24','./playlist-import.js?v=23','./library-desk.js?v=335','./rekordbox-export.js?v=17','./library-columns.js?v=22'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fh-library-repository-cache-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==location.origin)return;
 event.respondWith(fetch(req).then(async response=>{if(response.ok){const copy=response.clone();await caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}return response}).catch(async()=>await caches.match(req)|| (req.mode==='navigate'?await caches.match('./index.html'):Response.error())));
});

