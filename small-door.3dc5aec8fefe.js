/*! SMALLDOOR1: the one way into the Arcade's small games. Which games there are, what they are called and who may open them stands in the database, not here. No timer that repeats. */
(()=>{
'use strict';
const sb=window.WBW_SB;if(!sb||!document.createElement('dialog').showModal)return;
const KEEP='wbw-small',FRAME='/small-frame.1a124bdaa17b.html',ROW=/^sg-([a-z]{2,10})(\d{2})$/;
const TYPES={js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',mp3:'audio/mpeg',json:'application/json'};
const typeOf=name=>TYPES[name.split('.').pop()]||'application/octet-stream';
const uid=()=>sb.session()?.user?.id||'',wait=ms=>new Promise(f=>setTimeout(f,ms));
let who='',asked=null,games=[],tries=0,panel,frame,game,ctrl,music,step='',since=0,slow=0,told=false,saved=0;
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
 if(id!==who){close();for(const off of mounts.values())off();mounts.clear();who=id;asked=null;games=[];tries=0;if(id)tell()}
 if(!id)return Promise.resolve(false);
 return asked||=(async()=>{
  try{
   const rows=await ask('select=release,payload&release=like.sg-*&part=eq.-1&order=release.desc',null,id);
   if(who!==id)return false;
   games=take(rows);try{localStorage.setItem(listKey(),JSON.stringify(rows))}catch{}
  }catch{
   if(who!==id)return false;
   asked=null;if(!games.length)try{games=take(JSON.parse(localStorage.getItem(listKey())||'[]'))}catch{}
   if(tries++<2)setTimeout(()=>{if(who===id)ready()},tries*20000);
  }
  if(games.length)before();
  mount();tell();return games.length>0;
 })();
}
const available=()=>!!who&&uid()===who,find=key=>available()?games.find(g=>g.key===key):undefined;
const tell=()=>dispatchEvent(new CustomEvent('wbw-small',{detail:{state:'list'}}));
// ---------- the tiles on Home. The picture comes with the rows and stays in this browser
async function picture(g,name){
 const at=g.pics?.[name];if(!at)return'';
 const b=await bytes(g,at[0],at[1]);return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(new Blob([b],{type:'image/webp'}))});
}
function mount(){
 if(!window.WBW_HOME_GAME)return;
 for(const [key,off] of mounts)if(!find(key)){off();mounts.delete(key)}
 for(const g of games){
  if(mounts.has(g.key))continue;
  const id='wh-sg-'+g.key;mounts.set(g.key,window.WBW_HOME_GAME({id,title:g.tile||g.name,tagline:g.line||'',gameplayUrl:'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',showSticker:!!g.newUntil&&Date.now()<Date.parse(g.newUntil),open:()=>open(g.key)}));
  picture(g,'tile').then(u=>{const i=u&&document.querySelector('#'+id+' img');if(i)i.src=u}).catch(()=>{});
 }
}
// ---------- the files. They stay in this browser until the next version. The war saves share the space and come first: past half of it nothing is kept
let box;
const store=()=>box||=(async()=>{
 const e=await navigator.storage?.estimate?.();
 if(e?.quota&&e.usage>e.quota*.5){await caches.delete(KEEP);return null}
 const c=await caches.open(KEEP),mine=games.map(g=>'/small-parts/'+g.release+'/'+g.sha+'/');
 for(const k of await c.keys())if(!mine.some(m=>k.url.includes(m)))await c.delete(k);
 return c;
})().catch(()=>null);
const soon=p=>Promise.race([p,wait(3000)]).catch(()=>null);
async function bytes(g,from,n,signal){
 const c=await soon(store()),key='/small-parts/'+g.release+'/'+g.sha+'/'+from+'-'+n,hit=c&&await soon(c.match(key));
 if(hit)return new Uint8Array(await hit.arrayBuffer());
 const list=await Promise.all(Array.from({length:n},async(_,i)=>{
  const [row]=await ask('select=part,payload&release=eq.'+g.release+'&part=eq.'+(from+i),signal,who);
  if(row?.part!==from+i)throw Error('part');
  return Uint8Array.from(atob(row.payload),c=>c.charCodeAt(0));
 }));
 const all=new Uint8Array(list.reduce((a,b)=>a+b.length,0));let at=0;
 for(const b of list){all.set(b,at);at+=b.length}
 if(c)c.put(key,new Response(all.slice())).catch(()=>{});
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
function at(s){if(!since)return;step=s;try{localStorage.setItem(MARK,JSON.stringify([game.release,s,secs()]))}catch{}}
function stands(){clearTimeout(slow);slow=since=0;panel?.querySelectorAll('p').forEach(p=>p.remove());try{localStorage.removeItem(MARK)}catch{}}
function before(){try{const m=JSON.parse(localStorage.getItem(MARK)||'null');if(!m||since)return;localStorage.removeItem(MARK);report('the last opening never came up: '+String(m[0]).slice(0,12)+' got to '+String(m[1]).slice(0,40)+' at '+(+m[2]||0)+' s')}catch{}}
document.addEventListener('visibilitychange',()=>{if(since&&document.hidden&&!told){told=true;report('left while loading at '+step+' after '+secs()+' s');try{localStorage.removeItem(MARK)}catch{}}},true);
function late(){
 if(!since||!panel)return;
 told=true;report('still loading at '+step+' after '+secs()+' s');
 const p=document.createElement('p'),key=game.key,b=document.createElement('button');p.className='late';p.setAttribute('role','status');p.style.cssText='position:absolute;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom));z-index:3;background:#101728f2;color:#ffe7bd';
 p.textContent='This is taking long. ';b.type='button';b.textContent='Try again';b.style.cssText='margin-left:12px;padding:0 16px;border:1px solid #ffdfaa;border-radius:8px';b.onclick=()=>{close();open(key)};p.append(b);panel.append(p);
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
 const was=game;
 if(since){if(secs()>3&&!told)report('closed while loading at '+step+' after '+secs()+' s');stands()}
 ctrl?.abort();ctrl=null;removeEventListener('message',heard);
 letGo();game=null;
 if(music){const{lobby,held,play}=music;music=null;lobby._inCasino=held;if(play&&uid()===who&&!lobby.muted&&!document.hidden)lobby.play().catch(()=>{})}
 if(was)dispatchEvent(new CustomEvent('wbw-small',{detail:{state:'closed',key:was.key}}));
}
// It could not open: say so where the player is looking, with a way to try again
function fail(){
 if(!panel)return;if(since)report('failed at '+step+' after '+secs()+' s');
 const key=game.key;stands();ctrl?.abort();removeEventListener('message',heard);if(frame){const f=frame;frame=null;f.style.display='none';away(f)}
 const p=document.createElement('p'),b=document.createElement('button');p.setAttribute('role','status');p.textContent='It didn’t open. Check your signal. ';b.type='button';b.textContent='Try again';b.style.cssText='margin-left:8px;padding:0 16px;border:1px solid #ffdfaa;border-radius:8px';b.onclick=()=>{close();open(key)};p.append(b);panel.append(p);
}
function open(key){
 const g=find(key);if(!g||panel||document.querySelector('#wbw-preview[open]'))return false;
 game=g;told=false;since=Date.now();at('opened');clearTimeout(slow);slow=setTimeout(late,15000);
 const lobby=window.WBW_MUSIC;
 if(lobby){music={lobby,held:lobby._inCasino,play:!lobby.paused};lobby._inCasino=true;if(music.play)lobby.pause()}
 ctrl=new AbortController();
 panel=document.createElement('dialog');panel.id='wbw-preview';panel.className='ph-no-capture small-view';panel.dataset.small=key;panel.setAttribute('aria-label',g.name);
 panel.innerHTML='<header><button type="button">‹ Back</button><span></span></header><p role="status">Loading…</p>';
 panel.querySelector('button').onclick=close;panel.oncancel=e=>{e.preventDefault();close()};
 document.body.append(panel);panel.showModal();
 frame=document.createElement('iframe');frame.title=g.name;frame.setAttribute('sandbox','allow-scripts');frame.style.visibility='hidden';
 saved=0;addEventListener('message',heard);
 const mine=frame;frame.early=first(g,ctrl.signal);frame.early.catch(()=>{if(frame===mine)fail()});
 frame.src=FRAME;panel.append(frame);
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
 if(d.t==='hello'){at('frame');try{const files=await f.early;f.early=null;at('files');say({t:'start',files,late:Object.keys(g.late||{}),save:saves(g),me:{id:who}},Object.values(files).map(v=>v.data))}catch{if(frame===f)fail()}}
 else if(d.t==='save'){
  const k=String(d.k);if(k.length>60)return;
  try{if(d.v===null)localStorage.removeItem(saveKey(g)+k);else if(typeof d.v==='string'&&Object.entries(saves(g)).reduce((n,[i,x])=>n+(i===k?0:x.length),d.v.length)<262144)localStorage.setItem(saveKey(g)+k,d.v)}catch{if(!saved++)report('a save did not fit')}
 }
 else if(d.t==='edge'||d.t==='rpc'){
  try{const data=d.t==='edge'?await edge(g,d.body):await rpc(g,String(d.name),d.args);say({t:'answer',n:d.n,data})}catch(x){say({t:'answer',n:d.n,error:String(x&&x.message||x).slice(0,200),status:x&&x.status||0})}
 }
 // a file of page/late: read only now that the game asks for it, and only by a name on its list
 else if(d.t==='file'){try{const at=Object.hasOwn(g.late||{},d.name)&&g.late[d.name];if(!at)throw Error('not here');const b=await bytes(g,at[0],at[1],ctrl.signal);say({t:'answer',n:d.n,data:{data:b.buffer,type:typeOf(d.name)}},[b.buffer])}catch{say({t:'answer',n:d.n,error:'no file'})}}
 else if(d.t==='up'){f.style.visibility='';stands();f.focus()}
 else if(d.t==='gold'){for(const draw of ['econPaintStrip','econPaintHome'])try{window[draw]?.()}catch{}}
 else if(d.t==='error')report(String(d.what).slice(0,300));
 else if(d.t==='close')close();
 else if(d.t==='failed')fail();
}
// For Home, the Arcade menu and the Playing line. list(): what this player may open. pic(): a picture as data, '' if there is none. The event wbw-small tells of a new list and of a game that was closed
window.WBW_SMALL=Object.freeze({ready,open,list:()=>available()?games.map(g=>({key:g.key,name:g.name,line:g.line||'',isNew:!!g.newUntil&&Date.now()<Date.parse(g.newUntil)})):[],name:key=>find(key)?.name||'',pic:(key,name='tile')=>{const g=find(key);return g?picture(g,name).catch(()=>''):Promise.resolve('')}});
addEventListener('online',()=>{if(!asked)ready()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!asked&&who)ready()});
sb.onAuthChange(()=>setTimeout(ready,0));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
