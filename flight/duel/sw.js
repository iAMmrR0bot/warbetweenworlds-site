// Never intercept auth, gameplay or player-specific requests.
const cacheName='wbw-flight-duel-52',base=self.registration.scope
const urls=['/am-duel.9e5199ba67b9.webp','/icons/wbw-192.png','/icons/wbw-180.png'].map(x=>new URL(x,base).href)
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET')return
 if(u.href.startsWith(base)){u.search='';if(u.href===base+'index.html')u.href=base}
 if(u.href===base||urls.includes(u.href))e.respondWith(caches.match(u.href,{cacheName}).then(hit=>hit||fetch(e.request)))
})
