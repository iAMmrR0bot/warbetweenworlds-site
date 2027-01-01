'use strict'
const nameOfCache='wbw-wars-1',base=self.registration.scope
const paths=['','war.html','belt.js','/icons/wbw-192.png','/icons/wbw-180.png',
 '/thumb-crusade.dbdee2a5.webp','/thumb-warfare.b326323d.webp','/thumb-thebelt.03fb2175.webp',
 'lob-core.64cd11b1.js','lob-assets.cc1e7046.js','lob-art-crusade.c4b3c633.js','lob-art-warfare.c08c0659.js',
 'wow-rules.4faf7a40.js','bot-worker.f4d12e1a.js','lz-string.1.5.0.min.js',
 'portrait-glutenunray.09b4797d.jpg','portrait-camel-hand.c668f751.jpg','portrait-bob-the-fish.4f03dfb3.jpg',
 'portrait-general-biosis.9b0c1eec.jpg','portrait-lord-lipstick.078c2e7c.jpg','portrait-mr-ick.30599073.jpg',
 'portrait-gloop.b0798eab.jpg','portrait-gin-tommy.22b2b495.jpg','portrait-conx.f11f6b23.jpg']
const url=p=>new URL(p,base).href
const entries=paths.map(url)
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 const u=new URL(e.request.url)
 if(u.href.startsWith(base)){u.search='';u.hash='';if(u.href===base+'index.html')u.href=base}
 if(entries.includes(u.href))e.respondWith(caches.match(u.href,{cacheName:nameOfCache}).then(r=>r||fetch(e.request)))
})
async function verify(){
 const cache=await caches.open(nameOfCache)
 const found=new Set((await cache.keys()).map(r=>r.url))
 return entries.every(k=>found.has(k))
}
const ports=new Set()
let downloading
async function download(){
 const cache=await caches.open(nameOfCache)
 const queue=paths.slice(1)
 let n=0
 async function save(p){
   const src=p&&p!=='war.html'&&p!=='belt.js'&&!p.startsWith('/')?'/'+p:url(p)
   if(!await cache.match(url(p))){
     const res=await fetch(src,{cache:'reload',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000)})
     if(!res.ok)throw Error(p)
     const bytes=await res.arrayBuffer()
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
     const pin={'war.html':'190e7c4bd8b40e918d3c05ab9c21241ffd765c21ddcadc343e2c3644d4248923','belt.js':'0001f2937a7aec1621480922d615e05e486498ed976708c5bd46c7ac51941c84','lz-string.1.5.0.min.js':'95f4d1cbf099'}[p]||p.match(/\.([a-f0-9]{8,12})\./)?.[1]
     const type=res.headers.get('Content-Type')||''
     if(pin&&!hash.startsWith(pin)||!p&&!new TextDecoder().decode(bytes).includes(nameOfCache)||p.endsWith('.png')&&!type.startsWith('image/'))throw Error(p)
     await cache.put(url(p),new Response(bytes,{headers:{'Content-Type':p.endsWith('.js')?'text/javascript; charset=utf-8':type}}))
   }
   n++
   for(const port of ports)port.postMessage({count:n,total:paths.length})
 }
 const next=async()=>{while(queue.length)await save(queue.shift())}
 const results=await Promise.allSettled([next(),next(),next(),next()])
 for(const r of results)if(r.status==='rejected')throw r.reason
 await save('')
}
self.addEventListener('message',e=>{
 const port=e.ports[0]
 if(!port||!e.source?.url.startsWith(base))return
 e.waitUntil((async()=>{
   try{
     if(e.data==='save'){
       ports.add(port)
       if(!downloading)downloading=download().finally(()=>{downloading=null})
       await downloading
     }
     port.postMessage({ready:await verify()})
   }catch(err){port.postMessage({error:err.message||'Storage'})}
   finally{ports.delete(port)}
 })())
})
