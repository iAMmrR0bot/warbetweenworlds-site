// Safari can keep the old layout viewport as its visible area changes.
// Keep normal layouts and pinch zoom native. No work between viewport events.
;(()=>{
 const vv=window.visualViewport,root=document.documentElement
 if(!vv)return
 let pending=0,last=''
 function update(){
  pending=0
  if(!vv.width||!vv.height)return
  const iw=innerWidth,ih=innerHeight
  const w=Math.floor(Math.min(iw,vv.width)),h=Math.floor(Math.min(ih,vv.height))
  const x=Math.max(0,Math.floor(vv.offsetLeft)),y=Math.max(0,Math.floor(vv.offsetTop))
  const fit=vv.scale<=1.01&&w>0&&h>0&&(iw-w>1||ih-h>1||x||y)
  const key=fit?[x,y,w,h].join('/'):''
  if(key===last)return
  last=key
  root.toggleAttribute('data-visible-fit',!!fit)
  for(const [name,val] of [['x',x],['y',y],['w',w],['h',h]]){
   if(fit)root.style.setProperty('--view-'+name,val+'px')
   else root.style.removeProperty('--view-'+name)
  }
 }
 function schedule(){if(!pending)pending=requestAnimationFrame(update)}
 for(const target of [window,vv])target.addEventListener('resize',schedule,{passive:true})
 vv.addEventListener('scroll',schedule,{passive:true})
 window.addEventListener('pageshow',schedule)
 update()
})();
/*! SMALLDOOR1: the one way into the Arcade's small games. Which games there are, what they are called and who may open them stands in the database, not here. No timer that repeats, but the sign of life of a line that's open. */
(()=>{
'use strict';
const sb=window.WBW_SB;if(!sb||!document.createElement('dialog').showModal)return;
const KEEP='wbw-small',FRAME='/small-frame.c0169ff3d208.html',ROW=/^sg-([a-z]{2,10})(\d{2})$/;
const TYPES={js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',mp3:'audio/mpeg',json:'application/json'};
const typeOf=name=>TYPES[name.split('.').pop()]||'application/octet-stream';
const uid=()=>sb.session()?.user?.id||'',wait=ms=>new Promise(f=>setTimeout(f,ms));
let who='',asked=null,games=[],tries=0,panel,frame,game,ctrl,music,start=null,step='',since=0,slow=0,told=false,saved=0;
const mounts=new Map();
async function ask(query,signal,id){
 const url=sb.url+'/rest/v1/wbw_private_cabinets?'+query;
 for(let n=0;;n++){
  const s=sb.session();
  if(signal?.aborted||!id||uid()!==id||!s?.access_token)throw Error('stopped');
  // A line that goes quiet is given up and asked again; the later try waits longer
  const cut=new AbortController(),stop=()=>cut.abort();let res,quiet=0;const alive=()=>{clearTimeout(quiet);quiet=setTimeout(stop,n?20000:10000)};
  signal?.addEventListener('abort',stop);
  try{
   alive();res=await fetch(url,{credentials:'omit',cache:'no-store',signal:cut.signal,headers:{apikey:sb.anonKey,Authorization:'Bearer '+s.access_token}});
   if(res.ok){
    if(!res.body?.getReader)return await res.json();
    const from=res.body.getReader(),read=new TextDecoder();let text='';
    for(;;){alive();const {done,value}=await from.read();if(done)break;text+=read.decode(value,{stream:true})}
    return JSON.parse(text+read.decode());
   }
  }
  catch(e){if(signal?.aborted||n>1)throw e;await wait(900);continue}
  finally{clearTimeout(quiet);signal?.removeEventListener('abort',stop)}
  if(res.status===401&&n<2){await renew(n);continue}
  if(res.status>=500&&n<2){await wait(900);continue}
  throw Error('part '+res.status);
 }
}
async function renew(n){let t;try{await Promise.race([sb.refresh(),new Promise(f=>{t=setTimeout(f,n?20000:10000)})])}finally{clearTimeout(t)}}
/*! PREVIEWDOOR1: In development has a separate server-filtered list. Never mix it into Home, open rooms, links or the signed-in player's stored catalog. */
const host=document.getElementById('arcade-mount');
let previewGrid,previewOwner='',previews=[],ownBox,rows=[],request;
async function permitted(id,signal){
 const list=await ask('select=release,payload&release=like.qa-*&part=eq.-1&order=release.desc',signal,id);
 if(id!==who||id!==uid()||signal?.aborted)throw Error('changed');
 const found=new Map();
 for(const row of list){
  const m=/^qa-([a-z]{2,10})\d{2}$/.exec(row.release);
  if(!m||found.has(m[1]))continue;
  try{
   const data=JSON.parse(row.payload);
   if(data?.first&&data.name)found.set(m[1],{...data,release:row.release,key:'qa-'+m[1],preview:true});
  }catch{}
 }
 return [...found.values()];
}
function dropRows(){
 for(const row of rows)row.remove();
 rows=[];ownBox?.remove();ownBox=null;
}
function showPreviews(){
 if(!previews.length||!previewGrid?.isConnected||previewOwner!==uid())return;
 // The regular folder may arrive after this one. Keep its contents and open state.
 let folder=previewGrid.querySelector('#wbw-dev:not([data-review])');
 if(folder&&ownBox){if(ownBox.open)folder.open=true;ownBox.remove();ownBox=null}
 if(!folder){
  if(!ownBox){
   ownBox=document.createElement('details');ownBox.id='wbw-dev';ownBox.className='ph-no-capture';ownBox.dataset.review='';
   ownBox.innerHTML='<summary><svg width="23" height="20" viewBox="0 0 24 20" aria-hidden="true"><path d="M2 17V3a1 1 0 011-1h6l3 3h9a1 1 0 011 1v11a1 1 0 01-1 1H3a1 1 0 01-1-1ZM2 8h20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>In development</summary>';
  }
  folder=ownBox;
  if(folder.parentNode!==previewGrid)previewGrid.prepend(folder);
 }
 if(!rows.length)rows=previews.map(g=>{
  const row=document.createElement('div');row.className='dev-row';
  row.innerHTML='<div><strong></strong><small></small></div><button type="button" class="dev-start">Play</button>';
  row.querySelector('strong').textContent=g.name;row.querySelector('small').textContent=g.line||'';
  row.querySelector('button').onclick=()=>{if(row.isConnected&&previews.includes(g)&&previewOwner===uid())open(g.key)};
  return row;
 });
 for(const row of rows)if(row.parentNode!==folder)folder.append(row);
}
function syncPreviews(refresh=false){
 const id=uid(),grid=id&&id===who?host?.querySelector('.wbwa-cabinets'):null;
 if(!refresh&&id===previewOwner&&grid===previewGrid){showPreviews();return}
 request?.abort();dropRows();previewGrid=grid;previewOwner=id;previews=[];
 if(!grid)return;
 const req=request=new AbortController();
 permitted(id,req.signal).then(list=>{
  if(req!==request||!grid.isConnected)return;
  previews=list;showPreviews()
 }).catch(()=>{});
}
if(host){
 new MutationObserver(()=>syncPreviews()).observe(host,{childList:true,subtree:true});
 addEventListener('online',()=>{if(!panel&&previewGrid)syncPreviews(true)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!panel&&previewGrid)syncPreviews(true)});
}

// ---------- which games
const listKey=()=>'wbw-small-list:'+who;
function take(rows){
 const seen=new Set(),out=[];
 for(const r of rows){const m=ROW.exec(r.release);if(!m||seen.has(m[1]))continue;let d;try{d=JSON.parse(r.payload)}catch{continue}if(!d?.first||!d.name)continue;seen.add(m[1]);out.push({key:m[1],release:r.release,...d})}
 return out.sort((a,b)=>(a.order||99)-(b.order||99));
}
// One question per sign-in: the newest version of every game this account may read. Two later tries if the line was down.
function ready(){
 const id=uid();
 if(id!==who){close();for(const off of mounts.values())off();mounts.clear();who=id;asked=null;games=[];tries=0;syncPreviews();if(id){tell();early()}}
 if(!id)return Promise.resolve(false);
 return asked||=(async()=>{
  try{
   const rows=await ask('select=release,payload&release=like.sg-*&part=eq.-1&order=release.desc',null,id);
   if(who!==id)return false;
   games=take(rows);lookedAll=Date.now();looked={};try{localStorage.setItem(listKey(),JSON.stringify(rows))}catch{}
  }catch{
   if(who!==id)return false;
   asked=null;if(!games.length)try{games=take(JSON.parse(localStorage.getItem(listKey())||'[]'))}catch{}
   if(tries++<2)setTimeout(()=>{if(who===id)ready()},tries*20000);
  }
  if(games.length)before();
  mount();tell();tapped();return games.length>0;
 })();
}
const available=()=>!!who&&uid()===who,find=key=>available()?games.find(g=>g.key===key):undefined;
const tell=()=>dispatchEvent(new CustomEvent('wbw-small',{detail:{state:'list'}}));
/*! FRESHLIST1: which version is the newest is asked again when a game is tapped, and when the app comes back after ten minutes. Only the names travel; a version we don't have yet is read after that. What is open stays what it is */
let looking=null,lookFor='',looked={},lookedAll=0;
async function names(key,id){
 const rows=await ask('select=release&release=like.sg-'+key+'*&part=eq.-1&order=release.desc',null,id);if(who!==id)return;
 const top={};for(const r of rows){const m=ROW.exec(r.release);if(m&&(!key||m[1]===key))top[m[1]]||=r.release}
 const now=Date.now();if(!Object.keys(top).length)return;                       // an empty answer changes nothing
 const have=k=>games.find(g=>g.key===k)?.release,want=Object.keys(top).filter(k=>have(k)!==top[k]),gone=key?[]:games.filter(g=>!top[g.key]).map(g=>g.key);
 if(want.length){
  const got=await ask('select=release,payload&release=in.('+want.map(k=>top[k]).join(',')+')&part=eq.-1',null,id);if(who!==id)return;
  const fresh=take(got),keys=fresh.map(g=>g.key);games=[...games.filter(g=>!keys.includes(g.key)),...fresh].sort((a,b)=>(a.order||99)-(b.order||99));
  try{const old=JSON.parse(localStorage.getItem(listKey())||'[]').filter(r=>!keys.includes(ROW.exec(r.release)?.[1]));localStorage.setItem(listKey(),JSON.stringify([...got,...old]))}catch{}
 }
 if(gone.length){games=games.filter(g=>!gone.includes(g.key));try{localStorage.setItem(listKey(),JSON.stringify(JSON.parse(localStorage.getItem(listKey())||'[]').filter(r=>!gone.includes(ROW.exec(r.release)?.[1]))))}catch{}}
 if(key)looked[key]=now;else{lookedAll=now;looked={}}
 if(want.length||gone.length){mount();tell()}
}
function look(key=''){
 const id=who;if(!id||uid()!==id)return Promise.resolve();
 if(!asked)return ready();                                                       // the list itself never came: that question first
 if(looking&&(!lookFor||lookFor===key))return looking;
 const p=(looking||Promise.resolve()).then(()=>who===id?names(key,id):0).catch(()=>{}).then(()=>{if(looking===p)looking=null});
 lookFor=key;return looking=p;
}
const newest=key=>Date.now()-Math.max(lookedAll,looked[key]||0)<20000?Promise.resolve():Promise.race([look(key),wait(1000)]);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&asked&&!panel&&who&&lookedAll&&Date.now()-lookedAll>600000)look()});
// ---------- the tiles on Home. The picture comes with the rows and stays in this browser
async function picture(g,name){
 const at=g.pics?.[name];if(!at)return'';
 const b=await bytes(g,at[0],at[1]);return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(new Blob([b],{type:'image/webp'}))});
}
const faces=new Map();
function mount(list=games){
 if(!window.WBW_HOME_GAME)return;
 for(const [key,off] of mounts)if(!list.some(g=>g.key===key)){off();mounts.delete(key);faces.delete(key)}
 for(const g of list){
  const id='wh-sg-'+g.key,title=g.tile||g.name,isNew=!!g.newUntil&&Date.now()<Date.parse(g.newUntil),face=title+'|'+g.line+'|'+isNew,put=u=>{const i=u&&document.querySelector('#'+id+' img');if(i)i.src=u};
  if(!mounts.has(g.key)||faces.get(g.key)!==face){mounts.get(g.key)?.();faces.set(g.key,face);mounts.set(g.key,window.WBW_HOME_GAME({id,title,tagline:g.line||'',gameplayUrl:'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',showSticker:isNew,open:()=>{if(!games.length&&available())games=list;open(g.key)}}))}
  (list===games?picture(g,'tile'):kept(g)).then(put).catch(()=>{});
 }
}
// BALLFIRST1: the tiles this player had last time stand on Home at once, so nothing moves aside when the list comes. A tap before that waits for the list. Whoever never had one sees nothing
function early(){try{const l=take(JSON.parse(localStorage.getItem(listKey())||'[]'));if(l.length)mount(l)}catch{}}
async function kept(g){const at=g.pics?.tile,r=at&&await(await caches.open(KEEP)).match('/small-parts/'+g.release+'/'+g.sha+'/'+at[0]+'-'+at[1]);return r?new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=()=>ok('');r.arrayBuffer().then(b=>f.readAsDataURL(new Blob([b],{type:'image/webp'})),()=>ok(''))}):''}
// ---------- the files. They stay in this browser until the next version. The war saves share the space and come first: past half of it nothing is kept
let box;
const store=()=>box||=(async()=>{
 const e=await navigator.storage?.estimate?.();
 if(e?.quota&&e.usage>e.quota*.5){await caches.delete(KEEP);return null}
 const c=await caches.open(KEEP),mine=games.flatMap(g=>['/small-parts/'+g.release+'/'+g.sha+'/',...Object.values(g.late||{}).filter(a=>a[2]).map(a=>'/small-parts/same/'+a[2])]);
 for(const k of await c.keys())if(!mine.some(m=>k.url.includes(m)))await c.delete(k);
 return c;
})().catch(()=>null);
const soon=p=>Promise.race([p,wait(3000)]).catch(()=>null);
// KEEPFILES1: a file that says what is in it is kept under that, so the next version finds it here again
async function bytes(g,from,n,signal,same){
 const c=g.preview?null:await soon(store()),key=/^[0-9a-f]{20}$/.test(same||'')?'/small-parts/same/'+same:'/small-parts/'+g.release+'/'+g.sha+'/'+from+'-'+n,hit=c&&await soon(c.match(key));
 if(hit)return new Uint8Array(await hit.arrayBuffer());
 const list=await Promise.all(Array.from({length:n},async(_,i)=>{
  const [row]=await ask('select=part,payload&release=eq.'+g.release+'&part=eq.'+(from+i),signal,who);
  if(row?.part!==from+i)throw Error('part');
  return Uint8Array.from(atob(row.payload),c=>c.charCodeAt(0));
 }));
 const all=new Uint8Array(list.reduce((a,b)=>a+b.length,0));let at=0;
 for(const b of list){all.set(b,at);at+=b.length}
 if(c){const own=all.slice();Promise.resolve().then(()=>!key.startsWith('/small-parts/same/')||crypto.subtle.digest('SHA-256',own).then(h=>[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('').startsWith(same))).then(ok=>ok&&c.put(key,new Response(own))).catch(()=>{})}
 return all;
}
async function first(g,signal){
 const all=await bytes(g,g.first.from,g.first.n,signal),out={};
 for(const [name,at,len] of g.first.list)out[name]={data:all.slice(at,at+len).buffer,type:typeOf(name)};
 return out;
}
// ---------- how far an opening came. The closed page can't report, so this page does
const MARK='wbw_small_opening',secs=()=>Math.round((Date.now()-since)/1000);
const report=what=>{try{window.WBW_REPORT_ERROR?.({kind:'error',message:(game?.name||'Small games')+': '+what+' ('+(game?.release||'')+')',stack:null})}catch{}};
/*! GAMESTOP1: a game's error also goes to the site's crash list (it listens to console.error), once for each kind. And where a game stood that was closed in the middle: one line the game keeps itself */
const stops=new Set();
function stopped(what){
 report(what);const [head,...rest]=what.split(' | '),key=game.key+head.replace(/^(Uncaught |promise )+/,'').replace(/ at [\d: <]+$| \d+$/,'').replace(/\d+/g,'#');if(stops.has(key)||stops.size>7)return;stops.add(key);
 const e=Error(head);e.name='Small game '+game.release;e.stack=e.name+': '+head;console.error(e,rest.join(' | '));
}
function stood(how,g=game){if(!g||!who)return;try{const k=saveKey(g)+'at',t=localStorage.getItem(k);if(t===null)return;localStorage.removeItem(k);window.WBW_REPORT_ERROR?.({kind:'error',message:g.name+': '+how+' at '+t.slice(0,80)+' ('+g.release+')',stack:null})}catch{}}
function at(s){if(!since)return;step=s;try{localStorage.setItem(MARK,JSON.stringify([game.release,s,secs()]))}catch{}}
function stands(){clearTimeout(slow);slow=since=0;panel?.querySelectorAll('p').forEach(p=>p.remove());try{localStorage.removeItem(MARK)}catch{}}
function before(){try{const m=JSON.parse(localStorage.getItem(MARK)||'null');if(!m||since)return;localStorage.removeItem(MARK);report('the last opening never came up: '+String(m[0]).slice(0,12)+' got to '+String(m[1]).slice(0,40)+' at '+(+m[2]||0)+' s')}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame)stood('put away')},true);
document.addEventListener('visibilitychange',()=>{if(since&&document.hidden&&!told){told=true;report('left while loading at '+step+' after '+secs()+' s');try{localStorage.removeItem(MARK)}catch{}}},true);
function late(){
 if(!since||!panel)return;
 told=true;report('still loading at '+step+' after '+secs()+' s');
 const p=document.createElement('p'),key=game.key,b=document.createElement('button');p.className='late';p.setAttribute('role','status');p.style.cssText='position:absolute;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom));z-index:3;background:#101728f2;color:#ffe7bd';
 p.textContent='This is taking long. ';b.type='button';b.textContent='Try again';b.style.cssText='margin-left:12px;padding:0 16px;border:1px solid #ffdfaa;border-radius:8px';b.onclick=()=>{const s=start;close();open(key,s)};p.append(b);panel.append(p);
}
// ---------- open and close
// Off the screen at once. The page inside gets a moment to give back its 3D memory, its sound and its files, then it is taken out for good.
function away(f,then){
 f.early=null;let t=0;const out=()=>{clearTimeout(t);removeEventListener('message',gone);f.removeAttribute('src');f.remove();then?.()},gone=e=>{if(e.source===f.contentWindow&&e.data?.kind==='sg'&&e.data.t==='gone')out()};
 addEventListener('message',gone);t=setTimeout(out,500);try{f.contentWindow.postMessage({kind:'sg',t:'bye'},'*')}catch{out()}
}
function letGo(){
 const p=panel,f=frame;panel=frame=null;if(!p)return;
 try{p.close()}catch{}p.removeAttribute('id');p.style.display='none';
 if(f)away(f,()=>p.remove());else p.remove();
}
function close(){
 const was=game;if(was)stood('closed',was);
 if(since){if(secs()>3&&!told)report('closed while loading at '+step+' after '+secs()+' s');stands()}
 ctrl?.abort();ctrl=null;removeEventListener('message',heard);hushAll();
 letGo();game=null;start=null;
 if(music){const{lobby,held,play}=music;music=null;lobby._inCasino=held;if(play&&uid()===who&&!lobby.muted&&!document.hidden)lobby.play().catch(()=>{})}
 if(was&&!was.preview)dispatchEvent(new CustomEvent('wbw-small',{detail:{state:'closed',key:was.key}}));
 if(was?.topics?.length&&!was.preview)try{window.WBW_ARCADE_ALERTS?.refresh?.();window.WBW_OPENWAR1?.refresh?.()}catch{} // SMALLROOMS1
}
// It could not open: say so where the player is looking, with a way to try again
function fail(){
 if(!panel)return;if(since)report('failed at '+step+' after '+secs()+' s');
 const key=game.key;stands();ctrl?.abort();removeEventListener('message',heard);hushAll();if(frame){const f=frame;frame=null;f.style.display='none';away(f)}
 const p=document.createElement('p'),b=document.createElement('button');p.setAttribute('role','status');p.textContent='It didn’t open. Check your signal. ';b.type='button';b.textContent='Try again';b.style.cssText='margin-left:8px;padding:0 16px;border:1px solid #ffdfaa;border-radius:8px';b.onclick=()=>{const s=start;close();open(key,s)};p.append(b);panel.append(p);
}
// Size the open game against the visible page, including during Safari fold transitions.
// Keep the dialog's original CSS padding for safe areas and the Back header.
function fitGameView(box,signal){
 const vv=window.visualViewport;
 if(!vv)return;
 let raf=0,prev='';
 function fit(){
  raf=0;
  if(signal.aborted||!box.open||!vv.width||!vv.height)return;
  const w=Math.floor(Math.min(vv.width,innerWidth,document.documentElement.clientWidth||innerWidth));
  const h=Math.floor(Math.min(vv.height,innerHeight));
  if(w<1||h<1)return;
  const l=Math.max(0,Math.floor(vv.offsetLeft)),t=Math.max(0,Math.floor(vv.offsetTop));
  const next=[l,t,w,h].join('/');
  if(next===prev)return;
  prev=next;
  Object.assign(box.style,{inset:t+'px auto auto '+l+'px',width:w+'px',height:h+'px',minWidth:'0',minHeight:'0'});
 }
 function changed(){if(!raf)raf=requestAnimationFrame(fit)}
 const options={passive:true,signal};
 vv.addEventListener('resize',changed,options);
 vv.addEventListener('scroll',changed,options);
 window.addEventListener('resize',changed,options);
 window.addEventListener('pageshow',changed,options);
 signal.addEventListener('abort',()=>cancelAnimationFrame(raf),{once:true});
 fit();
}
function open(key,from){
 const g=find(key)||(available()&&previews.find(v=>v.key===key));if(!g||panel||document.querySelector('#wbw-preview[open]'))return false;
 stood('last seen',g);game=g;start=from||null;told=false;since=Date.now();at('opened');clearTimeout(slow);slow=setTimeout(late,15000);
 const lobby=window.WBW_MUSIC;
 if(lobby){music={lobby,held:lobby._inCasino,play:!lobby.paused};lobby._inCasino=true;if(music.play)lobby.pause()}
 ctrl=new AbortController();
 panel=document.createElement('dialog');panel.id='wbw-preview';panel.className='ph-no-capture small-view';panel.dataset.small=key;panel.setAttribute('aria-label',g.name);
 panel.innerHTML='<header><button type="button">‹ Back</button><span></span></header><p role="status">Loading…</p>';
 panel.querySelector('button').onclick=close;panel.oncancel=e=>{e.preventDefault();close()};
 document.body.append(panel);panel.showModal();fitGameView(panel,ctrl.signal);
 frame=document.createElement('iframe');frame.title=g.name;frame.setAttribute('sandbox','allow-scripts');// Chromium can suspend a hidden frame before the two animation frames that signal readiness.
 if(key==='ball'){frame.inert=true;frame.style.opacity='0'}else frame.style.visibility='hidden';
 saved=0;addEventListener('message',heard);
 const mine=frame,sig=ctrl.signal;frame.early=(g.preview?permitted(who,sig):newest(key)).then(list=>{
  const n=g.preview?list.find(v=>v.key===key):frame===mine&&find(key)||g;
  if(!n||sig.aborted)throw Error('unavailable');
  if(frame===mine){game=n;at('asked')}return first(n,sig)});frame.early.catch(()=>{if(frame===mine)fail()});
 frame.style.minWidth='0';frame.style.minHeight='0';frame.style.maxWidth='100%';frame.src=FRAME;panel.append(frame);
 return true;
}
// ---------- what the game's page may ask for
const saveKey=g=>'wbw-small:'+g.key+':'+who+':';
function saves(g){const out={},p=saveKey(g);try{for(const k of Object.keys(localStorage))if(k.startsWith(p))out[k.slice(p.length)]=localStorage.getItem(k)}catch{}return out}
async function edge(g,body,again=1,me=who){
 if(!g.fn)throw Error('not here');
 const s=sb.session();if(!me||s?.user?.id!==me||who!==me)throw Error('stopped');/*! MOVEOWNER1 */const cut=new AbortController(),t=setTimeout(()=>cut.abort(),20000);let r;
 try{r=await fetch(sb.url+'/functions/v1/'+g.fn+'?forceFunctionRegion=us-west-2',{method:'POST',signal:cut.signal,headers:{'Content-Type':'application/json',apikey:sb.anonKey,Authorization:'Bearer '+(s&&s.access_token)},body:JSON.stringify(body)})}
 catch{throw Object.assign(Error('Failed to fetch'),{status:0})}finally{clearTimeout(t)}
 if(r.status===401&&again){await renew(0);if(uid()!==me||who!==me)throw Error('stopped');return edge(g,body,0,me)}/*! MOVEOWNER1 */
 const j=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(Error(j&&j.message||'server'),{status:r.status});return j;
}
const rpc=(g,name,args)=>{if(!(g.calls||[]).includes(name))throw Error('not here');return sb.rpc(name,args)};
async function heard(e){
 const f=frame,g=game,d=e.data;
 if(!f||e.source!==f.contentWindow||d?.kind!=='sg')return;
 if(uid()!==who)return close();
 const say=(m,move)=>{if(frame===f)f.contentWindow.postMessage({kind:'sg',...m},'*',move||[])};
 if(d.t==='hello'){at('frame');try{const files=await f.early;f.early=null;at('files');say({t:'start',files,late:Object.keys(game.late||{}),save:saves(game),me:{id:who},from:start},Object.values(files).map(v=>v.data))}catch{if(frame===f)fail()}}
 else if(d.t==='save'){
  const k=String(d.k);if(k.length>60)return;
  try{if(d.v===null)localStorage.removeItem(saveKey(g)+k);else if(typeof d.v==='string'&&Object.entries(saves(g)).reduce((n,[i,x])=>n+(i===k?0:x.length),d.v.length)<262144)localStorage.setItem(saveKey(g)+k,d.v)}catch{if(!saved++)report('a save did not fit')}
 }
 else if(d.t==='edge'||d.t==='rpc'){
  try{const data=d.t==='edge'?await edge(g,d.body):await rpc(g,String(d.name),d.args);say({t:'answer',n:d.n,data})}catch(x){say({t:'answer',n:d.n,error:String(x&&x.message||x).slice(0,200),status:x&&x.status||0})}
 }
 // a file of page/late: read only now that the game asks for it, and only by a name on its list
 else if(d.t==='file'){try{const at=Object.hasOwn(g.late||{},d.name)&&g.late[d.name];if(!at)throw Error('not here');const b=await bytes(g,at[0],at[1],ctrl.signal,at[2]);say({t:'answer',n:d.n,data:{data:b.buffer,type:typeOf(d.name)}},[b.buffer])}catch{say({t:'answer',n:d.n,error:'no file'})}}
 else if(d.t==='up'){if(f.inert){f.style.opacity='';f.inert=false}else f.style.visibility='';stands();f.focus()}
 else if(d.t==='line')line(g,String(d.topic),m=>say({t:'room',topic:d.topic,...m}));
 else if(d.t==='say')tellRoom(String(d.topic),String(d.event),d.x);
 else if(d.t==='hush')hush(String(d.topic));
 else if(d.t==='share'){try{await share(g,String(d.code));say({t:'answer',n:d.n,data:true})}catch(x){say({t:'answer',n:d.n,error:'share'})}}
 else if(d.t==='gold'){for(const draw of ['econPaintStrip','econPaintHome'])try{window[draw]?.()}catch{}}
 else if(d.t==='error')stopped(String(d.what).slice(0,300));
 else if(d.t==='close')close();
 else if(d.t==='failed')fail();
}
/*! LIVELINE1: a game with rooms of its own (topics in its list). One line for all its rooms, open only while the game is; every room is a private one, the database says who may be in it. */
const rooms=new Map();let ws=null,ref=0,beat=0,again=0,pause=1000;
const put=m=>{try{ws.send(JSON.stringify({ref:String(++ref),...m}));return true}catch{return false}};
const enter=r=>{r.ref=String(ref+1);clearTimeout(r.due);r.due=setTimeout(()=>{if(!r.ok&&!r.mending)mend(r)},10000);return put( // no answer for ten seconds: once more
 {topic:'realtime:'+r.topic,event:'phx_join',join_ref:r.ref,/*! LINEFIX1: the server names this join when it closes it, so an older join's goodbye never counts for a newer one */payload:{config:{broadcast:{ack:false,self:false},presence:{key:''},private:true},access_token:sb.session()?.access_token}})};
// a room that closed (a sign-in lives an hour) or wouldn't open: a fresh sign-in and in again. LINEFIX1: after four times once every 30 seconds, without a new sign-in, for as long as the game wants the room
function mend(r){
 if(r.mending||rooms.get(r.topic)!==r)return;if(r.ok){r.tell({up:false});if(Date.now()-r.since>60000)r.tries=0}
 r.ok=false;const n=++r.tries;
 // A refresh that already started can finish after its socket has gone away.
 const s=ws;r.mending=setTimeout(async()=>{if(n<5)await renew(0).catch(()=>{});if(ws!==s)return;r.mending=0;if(rooms.get(r.topic)===r&&!r.ok&&ws?.readyState===1)enter(r)},n===1?0:n<5?1000*2**n:30000);
}
function lost(s){if(ws!==s)return;ws=null;clearInterval(beat);for(const r of rooms.values()){clearTimeout(r.due);clearTimeout(r.mending);r.mending=0;if(r.ok)r.tell({up:false});r.ok=false;r.tries=0}if(again||!rooms.size)return;again=setTimeout(()=>{again=0;dial()},pause);pause=Math.min(pause*2,15000)}
function dial(){
 if(ws||!rooms.size)return;clearTimeout(again);again=0;let s,alive=true;
 try{s=new WebSocket(sb.url.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(sb.anonKey)+'&vsn=1.0.0')}catch{again=setTimeout(()=>{again=0;dial()},pause);pause=Math.min(pause*2,15000);return}
 ws=s;
 s.onopen=()=>{if(ws!==s)return;for(const r of rooms.values())enter(r);clearInterval(beat);beat=setInterval(()=>{if(!alive){s.close();lost(s);return}alive=false;put({topic:'phoenix',event:'heartbeat',payload:{}})},25000)}; // the open line's own sign of life, as on the rest of the site
 s.onmessage=e=>{
  if(ws!==s)return;alive=true;let m;try{m=JSON.parse(e.data)}catch{return}
  const r=rooms.get(String(m.topic).replace(/^realtime:/,''));if(!r)return;const p=m.payload||{};
  if(m.event==='broadcast')r.tell({event:p.event,x:p.payload?.x??p.payload});
  else if(m.event==='phx_reply'){if(m.ref&&m.ref!==r.ref)return;if(p.status==='ok'&&!r.ok){clearTimeout(r.due);r.ok=true;r.since=Date.now();pause=1000;r.tell({up:true})}else if(p.status==='error'&&!r.ok)mend(r)}
  else if((m.event==='phx_close'||m.event==='phx_error')&&(!m.ref||m.ref===r.ref))mend(r);
 };
 s.onclose=s.onerror=()=>lost(s);
}
function line(g,topic,tell){
 if(!(g.topics||[]).some(t=>topic.startsWith(t))||rooms.size>4)return;
 const r={topic,tell,ok:false,tries:0,mending:0};rooms.set(topic,r);if(ws?.readyState===1)enter(r);else dial();
}
const tellRoom=(topic,event,x)=>{if(rooms.get(topic)?.ok)put({topic:'realtime:'+topic,event:'broadcast',payload:{type:'broadcast',event,payload:{x}}})};
function hush(topic){const r=rooms.get(topic);if(!r)return;clearTimeout(r.mending);clearTimeout(r.due);rooms.delete(topic);if(ws?.readyState===1)put({topic:'realtime:'+topic,event:'phx_leave',payload:{}});if(!rooms.size)hushAll()}
function hushAll(){for(const r of rooms.values()){clearTimeout(r.mending);clearTimeout(r.due)}rooms.clear();clearTimeout(again);again=0;clearInterval(beat);pause=1000;const s=ws;ws=null;if(s)try{s.close()}catch{}}
const back=()=>{if(document.hidden||ws||!rooms.size)return;pause=1000;dial()};
document.addEventListener('visibilitychange',back);addEventListener('online',back);
// Alerts and links name such a game by its key and a game's id, or an invite code: #key=...
const GAME=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,CODE=/^[A-Z0-9]{6,16}$/,live=key=>{const g=find(key);return g?.topics?.length?g:undefined};
async function share(g,code){
 if(!CODE.test(code))throw Error('code');const url=location.origin+'/#sg-'+g.key+'='+code;
 if(navigator.share)try{return await navigator.share({title:g.name,url})}catch(e){if(e?.name==='AbortError')return}
 await navigator.clipboard.writeText(url);if(typeof toast==='function')toast('Link copied.');
}
function go(key,what){
 what=String(what);const from=!live(key)?null:GAME.test(what)?{game:what.toLowerCase()}:CODE.test(what)?{link:what}:null;if(!from)return false;
 if(frame&&game?.key===key){start=from;frame.contentWindow.postMessage({kind:'sg',t:'go',from},'*');return true}
 close();return open(key,from);
}
// A link somebody texted opens in the phone's browser, never in the app on its Home Screen. So it says what came, and its code can be typed in the app
const app=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;let card;
const shut=()=>{card?.remove();card=null};
function invited(code,here){
 shut();const el=(t,x,c,on)=>{const e=document.createElement(t);e.textContent=x;if(c)e.className=c;if(on){e.type='button';e.onclick=on}return e};
 card=el('dialog','','sea-inv ph-no-capture');card.setAttribute('aria-label','You have a challenge');card.style.paddingTop='20px';
 card.append(el('h2','You have a challenge'),el('p','To answer in your app, tap Find a Game and type this code.'),el('b',code.slice(0,4)+' '+code.slice(4),'sea-inv-code'),
  el('button','Copy the code',here?'ghost-btn':'gold-btn',async e=>{try{await navigator.clipboard.writeText(code);e.target.textContent='Copied'}catch{}}),el('button',here?'Play here':'Sign in here instead',here?'gold-btn':'ghost-btn',()=>{shut();here?.()}));
 card.oncancel=shut;document.body.append(card);card.showModal();
}
function tapped(){
 const m=/^#(sg-)?([a-z]{2,10})=([0-9A-Za-z-]{6,36})$/.exec(location.hash);if(!m)return;const code=/^[A-Z0-9]{8}$/.test(m[3])&&m[3];
 if(!live(m[2])){if(m[1]&&code&&!uid())invited(code);return} // signed out: the address stays, so signing in here still opens it
 shut();history.replaceState(history.state,'',location.pathname+location.search);
 if(code&&/iPhone|iPad|iPod/.test(navigator.userAgent)&&!app())invited(code,()=>go(m[2],code));else go(m[2],m[3]);
}
// A code as typed in Find a Game: eight letters and numbers, or the whole link. true: it's one of ours and the game is opening
function typed(t){
 const s=String(t).trim(),m=/#(?:sg-)?([a-z]{2,10})=([0-9A-Za-z]{8})$/.exec(s),code=(m?m[2]:s.replace(/[\s-]/g,'')).toUpperCase(),key=m?m[1]:games.find(g=>g.topics?.length)?.key;
 return /^[A-Z2-9]{8}$/.test(code)&&!!key&&!!live(key)&&go(key,code);
}
/*! SMALLROOMS1: the open lobbies of these games, one question for all of them. Asked with Find a Game's other lists, and when the Arcade is looked at and the last answer is 45 seconds old */
let lobbies=[],lobbiesAt=0,lobbiesFor='';
async function openRooms(){
 if(!await ready()||!games.some(g=>g.topics?.length))return[];
 const me=who;lobbiesAt=Date.now();let r;try{r=await sb.rpc('small_rooms',{})}catch(e){if(/PGRST202|42883/.test(String(e?.code||'')+e?.message))return[];throw e}
 if(me!==who)return[];
 lobbies=(Array.isArray(r)?r:[]).filter(x=>live(x.kind)&&GAME.test(x.id)).map(x=>({...x,name:live(x.kind).name}));lobbiesFor=me;try{window.WBW_ARCADE_TURNS?.()}catch{}
 return lobbies;
}
function openCount(key){if(live(key)&&Date.now()-lobbiesAt>45000)openRooms().catch(()=>{});return lobbiesFor===who?lobbies.filter(x=>x.kind===key&&!x.mine).length:0}
addEventListener('hashchange',()=>{if(available())tapped()});
navigator.serviceWorker?.addEventListener('message',e=>{const d=e.data;if(d?.type==='wbw-open-more'&&d.game!=='sea')ready().then(()=>{if(live(d.game)&&!go(d.game,d.id)&&typeof toast==='function')toast('Close what you have open, then tap again.')})});
const MORE=window.WBW_MORE;
window.WBW_MORE=Object.freeze({title:k=>live(k)?.name||MORE?.title(k)||'',open:(k,id)=>live(k)?go(k,id):!!MORE?.open(k,id),chat:(k,id)=>live(k)?go(k,id):!!MORE?.chat(k,id),link:(k,c)=>live(k)?go(k,c):!!MORE?.link(k,c)});
// For Home, the Arcade menu and the Playing line. list(): what this player may open. pic(): a picture as data, '' if there is none. The event wbw-small tells of a new list and of a game that was closed
window.WBW_SMALL=Object.freeze({ready,open,rooms:openRooms,openCount,typed,codes:()=>available()&&games.some(g=>g.topics?.length),list:()=>available()?games.map(g=>({key:g.key,name:g.name,line:g.line||'',isNew:!!g.newUntil&&Date.now()<Date.parse(g.newUntil)})):[],name:key=>find(key)?.name||'',pic:(key,name='tile')=>{const g=find(key);return g?picture(g,name).catch(()=>''):Promise.resolve('')}});
addEventListener('online',()=>{if(!asked)ready()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!asked&&who)ready()});
if(!uid())setTimeout(tapped,0);
sb.onAuthChange(()=>setTimeout(ready,0));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
