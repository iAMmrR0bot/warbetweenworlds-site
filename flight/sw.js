'use strict';
// Only the Flight Mode directory registers this worker. No account responses.
const pack='wbw-flight-1', home=self.registration.scope
const files={
 '':'/flight/', 'manifest.webmanifest':'/flight/manifest.webmanifest',
 'invasion.html':'/arcade/gloop/defense.9575704f378b.html'
}
for(const name of [
 'arcade-bot.6ecf709985c6.js','arcade-boards.4dc606e4e948.js',
 'arcade-checkers.860221b3.js','arcade-chess.a3f0d427.js',
 'arcade-duo-bot.a9337ab1.js','arcade-duo.587bb71a5e2b.js',
 'arcade-connect4.39fde928.js','arcade-hangman.1b7223f8.js'
]) files[name]='/'+name
for(const path of [
 '/am-gloopdefense.b66a83972d4b.webp','/am-chess.9c6b1391647a.webp',
 '/am-connect4.1253500e0e86.webp','/am-hangman.5b084d6b2066.webp',
 '/am-checkers.e2bc2cd96d42.webp','/icons/wbw-180.png','/icons/wbw-192.png','/icons/wbw-512.png'
]) files[path]=path
const url=k=>new URL(k,home).href
const core=Object.keys(files).map(url)
const poolFiles=['billiards/','/billiards/cover.webp','/billiards/style.css','/billiards/game.js','/billiards/art.js','/billiards/physics.js','/billiards/faces.js','/billiards/sound.js']
for(const name of poolFiles)files[name]=name==='billiards/'?'/flight/billiards/':name
const pool=poolFiles.map(url)
const keys=core.concat(pool)
const poolVersion='travel18'
const storage=k=>pool.includes(k)?k+'?offline='+poolVersion:k
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 const cache=await caches.open(pack)
 // Keep the saved pack available until the replacement files are ready.
 const targets=['/billiards/physics.js','/billiards/game.js','/billiards/style.css','billiards/','/billiards/art.js']
 if(await cache.match(storage(url('billiards/')))){
  try{
   const next=await Promise.all(targets.map(getFile))
   if(!(await next[0].clone().text()).includes('const kitchen=s=>!!s.hand')||
      !(await next[1].clone().text()).includes('function rollStep(')||!(await next[1].clone().text()).includes('function rematchControls(')||!(await next[2].clone().text()).includes('--header-gap')||!(await next[3].clone().text()).includes('header29')||!(await next[3].clone().text()).includes('game.js?v=rematch33')||!(await next[4].clone().text()).includes('baize(c,1040,400)'))throw Error('Waiting for updated pool assets')
   for(const [i,key] of targets.entries())await cache.put(storage(url(key)),next[i])
  }catch{}
 }
 const page=await cache.match(home)
 if(page&&!(await page.text()).includes('id="billiards"')){
   try{const fresh=await getFile('');if((await fresh.clone().text()).includes('id="billiards"'))await cache.put(home,fresh)}catch{}
 }
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin)return
 if(u.href.startsWith(home)){
   u.search=''
   if(u.href===home+'index.html')u.href=home
 }
 if(u.pathname.startsWith('/billiards/')){
   if(e.request.mode==='navigate')return
   u.search=''
 }
 if(u.href===home+'billiards/index.html')u.href=home+'billiards/'
 if(keys.includes(u.href))e.respondWith(caches.match(storage(u.href),{cacheName:pack}).then(hit=>hit||fetch(e.request)))
})
async function complete(){
 const c=await caches.open(pack)
 const present=new Set((await c.keys()).map(r=>r.url))
 const available=list=>list.every(k=>present.has(storage(k)))
 return {ready:available(keys),core:available(core),pool:available(pool),version:poolVersion}
}
async function getFile(k){
 const src=files[k]
 const res=await fetch(src,{credentials:'omit',cache:'reload',redirect:'error',signal:AbortSignal.timeout(65000)})
 if(!res.ok)throw Error(src)
 const data=await res.arrayBuffer()
 const pin=src.match(/\.([0-9a-f]{8,12})\./)?.[1]
 if(pin){
   const hash=await crypto.subtle.digest('SHA-256',data)
   if(!Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('').startsWith(pin))throw Error(src)
 }
 let body=data,type=res.headers.get('Content-Type')||''
 if(pool.includes(url(k))){
   const expected=k==='billiards/'?'text/html':k.endsWith('.webp')?'image/webp':k.endsWith('.css')?'text/css':'javascript'
   if(!type.includes(expected))throw Error('Bad pool file')
   if(k==='billiards/'){
     const html=new TextDecoder().decode(data)
     if(!html.includes('<body data-flight>')||html.includes('session.js')||!html.includes('game.js?v=rematch33'))throw Error('Bad offline table')
   }
   if(k.endsWith('game.js')&&!new TextDecoder().decode(data).includes("hasAttribute('data-flight')"))throw Error('Bad pool build')
   if(k.endsWith('game.js')&&!new TextDecoder().decode(data).includes('function rematchControls('))throw Error('Stale pool build')
 }else if(k==='invasion.html'){
   // Offline copy has no leaderboard, trailer, legacy links or streaming music.
   body=new TextDecoder().decode(data).replaceAll('wbw.gloop.journey.','wbw.flight.gloop.')
     .replace('oldRun();loadRoster()','loadRoster()')
     .replace(/let scoreOn=get[^\n]+/,'let scoreOn=false')
     .replace('Sign in to save it and earn gold.','Flight Mode · practice only')
     .replace('</head>','<style>#endBoard,#watchFilm,#toBoard,#music{display:none!important}</style></head>')
   const script=body.split('<script>')[1].split('</script>')[0]
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(script))
   body=body.replace(/'sha256-[^']+'/, "'sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))+"'")
   type='text/html; charset=utf-8'
 }else if(k.endsWith('.js')){
   body=new TextDecoder().decode(data).replace(/wbw_arcade_(duo|boards)_v1/g,'wbw_flight_$1_v1')
     .replace("back: 'ARCADE'", "back: 'FLIGHT'")
   type='text/javascript; charset=utf-8'
 }else if(!k && !new TextDecoder().decode(data).includes('data-pack="'+pack+'"'))throw Error('version')
 else if(k.endsWith('.webp')||k.endsWith('.png')){
   if(!type.startsWith('image/'))throw Error('art')
 }else if(k.endsWith('.webmanifest'))JSON.parse(new TextDecoder().decode(data))
 return new Response(body,{headers:{'Content-Type':type}})
}
const listeners=new Set()
let downloading
async function download(){
 const cache=await caches.open(pack)
 // Cache the launch page last, so an interrupted first download can be retried.
 let count=0
 const queue=Object.keys(files).filter(Boolean)
 async function run(){
   while(queue.length){
     const k=queue.shift()
     const key=storage(url(k))
     if(!await cache.match(key))await cache.put(key,await getFile(k))
     count++
     for(const port of listeners)port.postMessage({progress:Math.floor(count*100/keys.length)})
   }
 }
 const results=await Promise.allSettled([run(),run(),run(),run()])
 for(const r of results)if(r.status==='rejected')throw r.reason
 await cache.put(home,await getFile(''))
}
self.addEventListener('message',e=>{
 const port=e.ports[0]
 if(!port||!e.source?.url.startsWith(home))return
 e.waitUntil((async()=>{
   try{
     if(e.data==='download'||e.data?.action==='download'){
       listeners.add(port)
       if(!downloading)downloading=download().finally(()=>{downloading=null})
       await downloading
     }
     const status=await complete()
     // A still-open v1 menu should keep advertising the five games it knows.
     if(!e.data?.version)status.ready=status.core
     port.postMessage(status)
   }catch(err){port.postMessage({error:err.name||'Error'})}
   finally{listeners.delete(port)}
 })())
})
