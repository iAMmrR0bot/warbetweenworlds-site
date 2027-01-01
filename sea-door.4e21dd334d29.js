/*! SEADOOR1: the way into Generals at Sea. The game's page and files wait in the database, and the database decides who may read them; for anyone else nothing shows and nothing loads. No timer that repeats. */
(()=>{
'use strict';
const sb=window.WBW_SB;if(!sb)return;
const KEEP='wbw-sea',FRAME='/sea-frame.4eb602c5bcb8.html',FAMILY='t08',KIND='sea',NAME='Generals at Sea';
const TYPES={js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',mp3:'audio/mpeg',json:'application/json'};
const id=()=>sb.session()?.user?.id||'',wait=ms=>new Promise(f=>setTimeout(f,ms));
let who='',asked=null,meta=null,release='',panel,frame,quit,ctrl,music,last='',step='',since=0,slow=0,told=false;
async function ask(query,signal,uid){
 const url=sb.url+'/rest/v1/wbw_private_cabinets?'+query;
 for(let n=0;;n++){
  const s=sb.session();
  if(signal?.aborted||!uid||id()!==uid||!s?.access_token)throw Error('stopped');
  // A line that goes quiet for ten seconds is given up and asked again.
  const cut=new AbortController(),stop=()=>cut.abort();let res,quiet=0;const alive=()=>{clearTimeout(quiet);quiet=setTimeout(stop,n?20000:10000)}; // SEADOOR2: a later try waits longer, for a slow but good answer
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
  // SEADOOR2B: a renewal that stays silent costs one try; the next one waits longer for the same renewal, then the question counts as failed
  if(res.status===401&&n<2){let t;try{await Promise.race([sb.refresh(),new Promise(f=>{t=setTimeout(f,n?20000:10000)})])}finally{clearTimeout(t)}continue}
  if(res.status>=500&&n<2){await wait(900);continue}
  throw Error('part '+res.status);
 }
}
// One question per sign-in: the newest version this account may read.
function ready(){
 const uid=id();
 if(uid!==who){close();who=uid;asked=meta=null;release='';box=null}
 if(!uid)return Promise.resolve(false);
 return asked||=(async()=>{
  try{
   const [row]=await ask('select=release,payload&release=like.'+FAMILY+'*&part=eq.-1&order=release.desc&limit=1',null,uid);
   if(who!==uid)return false;
   if(row){meta=JSON.parse(row.payload);release=row.release;before();setTimeout(tapped,0)}
   dispatchEvent(new Event('wbw-sea-ready'));
   return!!meta;
  }catch{if(who===uid)asked=null;return false}
 })();
}
const available=()=>!!meta&&!!who&&id()===who;
// Parts stay in this browser until the next version. The war saves share the space and come first: past half of it, nothing is kept.
let box;
const store=()=>box||=(async()=>{
 const e=await navigator.storage?.estimate?.(),mine='/sea-parts/'+release+'/'+meta.sha+'/';
 if(e?.quota&&e.usage>e.quota*.5){await caches.delete(KEEP);return null}
 const c=await caches.open(KEEP);
 for(const k of await c.keys())if(!k.url.includes(mine))await c.delete(k);
 return c;
})().catch(()=>null);
const soon=p=>Promise.race([p,wait(3000)]).catch(()=>null);
async function bytes(from,n,signal){
 const c=await soon(store()),key='/sea-parts/'+release+'/'+meta.sha+'/'+from+'-'+n,hit=c&&await soon(c.match(key));
 if(hit)return new Uint8Array(await hit.arrayBuffer());
 const list=await Promise.all(Array.from({length:n},async(_,i)=>{
  const [row]=await ask('select=part,payload&release=eq.'+release+'&part=eq.'+(from+i),signal,who);
  if(row?.part!==from+i)throw Error('part');
  return Uint8Array.from(atob(row.payload),c=>c.charCodeAt(0));
 }));
 const all=new Uint8Array(list.reduce((a,b)=>a+b.length,0));let at=0;
 for(const b of list){all.set(b,at);at+=b.length}
 if(c)c.put(key,new Response(all.slice())).catch(()=>{});
 return all;
}
const type=name=>TYPES[name.split('.').pop()]||'application/octet-stream';
async function file(name,signal){
 if(!Object.hasOwn(meta.files,name))return null;
 const [from,n]=meta.files[name];
 return{data:(await bytes(from,n,signal)).buffer,type:type(name)};
}
async function first(signal){
 const all=await bytes(meta.first.from,meta.first.n,signal),out={};
 for(const [name,at,len] of meta.first.list)out[name]={data:all.slice(at,at+len).buffer,type:type(name)};
 return out;
}
// How far an opening came. The closed page can't report, so this page does it: when it takes long, when the player leaves meanwhile, and at the next visit when it never came up.
const MARK='wbw_sea_opening',secs=()=>Math.round((Date.now()-since)/1000);
const report=what=>{try{window.WBW_REPORT_ERROR?.({kind:'error',message:NAME+': '+what+' ('+release+')',stack:null})}catch{}};
function at(s){if(!since)return;step=s;try{localStorage.setItem(MARK,JSON.stringify([release,s,secs()]))}catch{}}
function stands(){clearTimeout(slow);slow=since=0;panel?.querySelectorAll('p').forEach(p=>p.remove());try{localStorage.removeItem(MARK)}catch{}}
function before(){try{const m=JSON.parse(localStorage.getItem(MARK)||'null');localStorage.removeItem(MARK);if(m&&!since)report('the last opening never came up, it got to '+String(m[1]).slice(0,40)+' at '+(+m[2]||0)+' s')}catch{}}
document.addEventListener('visibilitychange',()=>{if(since&&document.hidden&&!told){told=true;report('left while loading at '+step+' after '+secs()+' s');try{localStorage.removeItem(MARK)}catch{}}},true);
function late(){
 if(!since||!panel)return;
 told=true;report('still loading at '+step+' after '+secs()+' s');
 const p=document.createElement('p');p.className='late';panel.append(p);
 p.setAttribute('role','status');p.style.cssText='position:absolute;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom));z-index:3;background:#101728f2;color:#ffe7bd';
 p.textContent='This is taking long. ';const b=document.createElement('button');b.type='button';b.textContent='Try again';b.style.cssText='margin-left:12px;padding:0 16px;border:1px solid #ffdfaa;border-radius:8px';b.onclick=()=>{const o=opened;opened={};close();open(o)};p.append(b);
}
let opened={};
function close(){
 const was=!!panel;
 if(since){if(secs()>3&&!told)report('closed while loading at '+step+' after '+secs()+' s');stands()}
 ctrl?.abort();ctrl=null;quit?.();quit=null;removeEventListener('message',heard);
 frame=null;panel?.remove();panel=null;
 if(music){const{lobby,held,play}=music;music=null;lobby._inCasino=held;if(play&&id()===who&&!lobby.muted&&!document.hidden)lobby.play().catch(()=>{})}
 if(was)try{window.WBW_ARCADE_ALERTS?.refresh?.()}catch{}
 const o=opened;opened={};if(was)o.left?.();
}
function fail(){if(!panel)return;if(since)report('failed at '+step+' after '+secs()+' s');stands();close();dispatchEvent(new CustomEvent('wbw-sea',{detail:{state:'failed'}}))}
const share=async(url,text)=>{try{if(navigator.share)return await navigator.share({url,text})}catch(e){if(e?.name==='AbortError')return}try{await navigator.clipboard.writeText(url);return'copied'}catch{}};
// from: 'launch' the title was just on the screen, 'home', 'arcade'. at: a game or an invite to open first
function open(how={}){
 const {from='',daily}=how,start=daily?{daily:true}:how.start; // DAILYGAME2: the day's battle
 if(panel||!available()||document.querySelector('#wbw-preview[open]'))return false;
 opened=how;told=false;since=Date.now();at('opened');clearTimeout(slow);slow=setTimeout(late,15000);
 const lobby=window.WBW_MUSIC;
 if(lobby){music={lobby,held:lobby._inCasino,play:!lobby.paused};lobby._inCasino=true;if(music.play)lobby.pause()}
 ctrl=new AbortController();
 panel=document.createElement('dialog');panel.id='wbw-preview';panel.className='ph-no-capture sea-view';panel.setAttribute('aria-label',NAME);
 panel.innerHTML='<header><button type="button">‹ Back</button><span></span></header><p role="status">Loading…</p>';
 panel.querySelector('button').onclick=close;
 panel.oncancel=e=>{e.preventDefault();close()};
 document.body.append(panel);panel.showModal();
 frame=document.createElement('iframe');frame.title=NAME;frame.setAttribute('sandbox','allow-scripts');frame.style.visibility='hidden';
 addEventListener('message',heard);
 const mine=frame;frame.early=first(ctrl.signal);frame.early.catch(()=>{if(frame===mine)fail()});
 frame.src=FRAME+'#site'+(from==='launch'&&!start?'&menu':'');panel.append(frame);
 quit=serveFrame(frame,sb,{rpc:meta.calls,topics:meta.topics||[],fn:meta.fn,start,daily,film:window.WBW_SEA_LAUNCH?.film&&(()=>new Promise(done=>{if(!window.WBW_SEA_LAUNCH.film(()=>{frame?.focus();done()}))done()})),only:meta.only||undefined,share,close,after(name,got){if(name==='sea_gold'&&got?.booked>0)for(const draw of ['econPaintStrip','econPaintHome'])try{window[draw]?.()}catch{}}});
 return true;
}
async function heard(e){
 const f=frame,d=e.data;
 if(!f||e.source!==f.contentWindow)return;
 if(since&&d?.kind==='gx')at('call '+String(d.t).slice(0,12));
 if(d?.kind!=='p2')return;
 if(id()!==who)return close();
 const say=(m,move)=>{if(frame===f)f.contentWindow.postMessage({kind:'p2',...m},'*',move||[])},saveKey='wbw_sea_v1:'+who;
 if(since&&d.t!=='save')at(d.t==='file'?'asks '+String(d.name).slice(0,30):String(d.t).slice(0,30));
 if(d.t==='hello'){
  try{const files=await f.early;let save='';try{save=localStorage.getItem(saveKey)||''}catch{}say({t:'start',files,save},Object.values(files).map(v=>v.data));at('files handed over')}catch{if(frame===f)fail()}
 }else if(d.t==='file'){
  try{const r=await file(String(d.name),ctrl.signal);say({t:'file',n:d.n,...r||{}},r?[r.data]:[]);at('got '+String(d.name).slice(0,30))}catch{say({t:'file',n:d.n,lost:true})}
 }else if(d.t==='save'){
  if(typeof d.value==='string'&&d.value.length<262144&&d.value!==last)try{JSON.parse(d.value);localStorage.setItem(saveKey,last=d.value)}catch{}
 }
 else if(d.t==='up'){panel.querySelector('p:not(.late)')?.remove();f.style.visibility='';f.focus()}
 else if(d.t==='ready')stands();
 else if(d.t==='error')report(String(d.what).slice(0,200));
 else if(d.t==='failed')fail();
}
// Alerts, the Home list and links name a game by its short kind and its id, or by an invite code.
const GAME=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,CODE=/^[A-Z0-9]{12}$/;
function go(kind,what,chat){
 if(kind!==KIND||!available())return false;
 what=String(what);const start=GAME.test(what)?{game:what.toLowerCase(),chat:!!chat}:CODE.test(what)?{link:what}:null;
 if(!start)return false;
 close();return open({start});
}
// SEAHOME1: signed out, the page says what the link is and gives its short code; the address stays, so signing in here still opens it. Signed in in an iPhone's browser it asks: here, or saved for the app.
let invites=null;
// SEALINK1: a link opened while signed out is remembered in this browser for an hour. Signing in with Google, or by the link in the mail, leaves the page and used to lose it.
// Whoever signs in here after that plays here, so nothing is asked again.
const LATER='wbw_sea_invite';
function later(code){try{
 if(code)return localStorage.setItem(LATER,code+Date.now());
 const v=localStorage.getItem(LATER)||'';if(v)localStorage.removeItem(LATER);
 return/^[A-Z0-9]{12}[0-9]{13}$/.test(v)&&Date.now()-v.slice(12)<36e5?v.slice(0,12):'';
}catch{return''}}
// An iPad's browser calls itself a Mac. Only a Mac has no touch.
const apple=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
const gone=e=>String(e?.message||'').includes('sea_gone')||e?.code==='sea_gone';
function tapped(){
 const m=/^#sea=([0-9A-Za-z-]{12,36})(?![0-9A-Za-z-])/.exec(location.hash),what=m?m[1].toUpperCase():'';let code=CODE.test(what)?what:'';
 if(!available()){if(code&&!id()){later(code);invites?.out(code)}return}
 const here=later();
 if(m)history.replaceState(history.state,'',location.pathname+location.search);else if(!(code=here))return;
 if(code&&code!==here&&invites&&apple()&&!invites.app())invites.inn(code);
 else if(code){ // no answer for four seconds: the challenge opens as it always did, and a late answer changes nothing
  const me=who;let done;const once=f=>{if(!done){done=true;if(who===me)f()}};
  setTimeout(()=>once(()=>go(KIND,code)),4000);keep(code).then(r=>once(()=>follow(r)),e=>once(()=>gone(e)&&invites?invites.over():go(KIND,code)));
 }
 else go(KIND,what);
}
const KNOWS=2,WHY={sea_code:'A code has six letters and numbers.',sea_gone:'That game isn’t open any more.',sea_cap:'You’re in 25 games. Finish one first.',sea_newer:'Close the app and open it again first.'};
const why=e=>WHY[Object.keys(WHY).find(k=>String(e?.message||'').includes(k)||e?.code===k)]||'That didn’t work. Try again.';
// The open lobbies this player may join, and their own. Only asked together with Find a Game's other lists.
const rooms=()=>ready().then(ok=>ok?sb.rpc('sea_rooms',{p_knows:KNOWS}).then(r=>r?.rooms||[]):[]);
// A link put on the account: only a bookmark, the seat stays open. The answer says where it leads: a game you're in, a lobby, or the challenge.
const keep=code=>sb.rpc('sea_keep',{p_code:code,p_knows:KNOWS});
const follow=(r,how={})=>{close();return open({...how,start:r.lobby?{room:r.id}:r.in?{game:r.id}:{link:r.code}})};
// A code as typed: six letters, twelve, or the whole link.
const read=t=>{const s=String(t).trim(),m=/#sea=([0-9A-Za-z]{12})/.exec(s);return(m?m[1]:s.replace(/[\s-]/g,'')).toUpperCase()};
const typed=async t=>{const c=read(t);if(!/^([A-Z2-9]{6}|[A-Z2-9]{12})$/.test(c))throw Error('sea_code');return keep(c)};
window.WBW_SEA=Object.freeze({ready,available,open,close,rooms,keep,typed,follow,why,gone,apple,invites(x){invites=x;tapped()}});
window.WBW_MORE=Object.freeze({title:kind=>kind===KIND&&available()?NAME:'',open:(kind,id)=>go(kind,id),chat:(kind,id)=>go(kind,id,true),link:(kind,code)=>go(kind,code)});
// LOADFIX1: an alert shows it is on its way, asks again, and says so when it can't open.
const soonOpen=then=>window.WBW_LOAD.page({name:'more alert',text:'Opening your game…',delay:350,back(){}},()=>ready().then(ok=>{if(!ok&&id()&&!asked)throw Error('door')})).then(()=>{if(!then()&&id()&&typeof toast==='function')toast('That game is over or no longer open.')},()=>{});
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='wbw-open-more'&&e.data.game===KIND)soonOpen(()=>go(e.data.game,e.data.id,e.data.chat===true))});
addEventListener('hashchange',tapped);
if(!id())setTimeout(tapped,0);
sb.onAuthChange(()=>setTimeout(ready,0));if(id()&&/^#sea=/.test(location.hash))soonOpen(()=>true);else ready();
// Answers the page inside for the sign-in. The sign-in itself never goes in: every call gets its token here.
function serveFrame(frame, SB, { daily, rpc = [], fn, share, close, after, file, store, only, topics, start, film } = {}) {
  const may = new Set(rpc), now = () => { const s = SB.session(); return s && s.user ? { access_token: '@', user: { id: s.user.id } } : null; }; let was = JSON.stringify(now());
  const edge = async (b, again = 1) => { const s = SB.session(), me = s?.user?.id; let r; try { r = await fetch(SB.url + '/functions/v1/' + fn + '?forceFunctionRegion=us-west-2', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB.anonKey, Authorization: 'Bearer ' + (s && s.access_token) }, body: JSON.stringify(b) }); } catch (e) { throw Error('Failed to fetch'); } if (r.status === 401 && again) { await SB.refresh(); if (SB.session()?.user?.id !== me) throw Error('stopped'); /*! SEAOWNER1 */ return edge(b, 0); } const j = await r.json().catch(() => null); if (!r.ok) throw Object.assign(Error(j && j.message || 'server'), { status: r.status }); return j; };
  const lines = new Map(), say = (i, e, data) => { try { frame.contentWindow.postMessage({ kind: 'gx', t: 'line', i, e, data }, '*'); } catch (x) { } }, shut = i => { const l = lines.get(i); lines.delete(i); if (l) l.close(); };
  const line = i => { if (lines.has(i)) return; if (lines.size > 3) return say(i, 'close'); let l; try { l = new WebSocket(SB.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(SB.anonKey) + '&vsn=1.0.0'); } catch (x) { return say(i, 'close'); } lines.set(i, l); l.onopen = () => say(i, 'open'); l.onmessage = e => say(i, 'message', e.data); l.onclose = l.onerror = () => { if (lines.get(i) === l) { lines.delete(i); say(i, 'close'); } }; };
  const pass = ({ i, data }) => { const l = lines.get(i); if (!l || l.readyState !== 1) return; const m = JSON.parse(data); if (topics && m.topic !== 'phoenix' && !topics.some(t => String(m.topic).startsWith(t))) return; if (m.payload && m.payload.access_token) m.payload.access_token = SB.session()?.access_token; l.send(JSON.stringify(m)); };
  const DO = { file: p => { if (!file) throw Error('no file'); return file(String(p)); }, store: v => store ? v == null ? store.get() : typeof v === 'string' && v.length < 200000 ? store.set(v) : null : null, open: ({ i }) => line(i), send: pass, shut: ({ i }) => shut(i), film: () => film ? film() : null, hello: () => ({ only, start, film: !!film, url: SB.url, anonKey: SB.anonKey, session: now() }), refresh: async () => { await SB.refresh(); return now(); }, rpc: ({ f, a }) => { if (!may.has(f)) throw Error('not here'); return Promise.resolve(SB.rpc(f, a)).then(r => { if (after) try { after(f, r); } catch (x) { } return r; }); }, edge: b => edge(b), daily: b => { if (!daily) throw Error('not here'); return daily(b); }, share: ({ url, text }) => share ? share(url, text) : null, close: () => close && close() };
  const on = async e => { if (e.source !== frame.contentWindow || e.data?.kind !== 'gx' || !Object.hasOwn(DO, e.data.t)) return; const { n, t, a } = e.data, back = o => { try { frame.contentWindow.postMessage({ kind: 'gx', n, ...o }, '*'); } catch (x) { } }; try { const r = await DO[t](a); if (n) back({ data: r }); } catch (x) { if (n) back({ error: String(x && x.message || x), status: x && x.status }); } };
  addEventListener('message', on); const off = SB.onAuthChange ? SB.onAuthChange(() => { const s = now(), k = JSON.stringify(s); if (k === was) return; was = k; try { frame.contentWindow.postMessage({ kind: 'gx', t: 'session', data: s }, '*'); } catch (x) { } }) : null;
  // stop.go({ game } or { game, chat: true } or { link }): somebody tapped an alert or a link while the frame is already open. When it isn't, the same thing goes in as start
  const stop = () => { removeEventListener('message', on); for (const i of [...lines.keys()]) shut(i); if (typeof off === 'function') off(); }; stop.go = x => { try { frame.contentWindow.postMessage({ kind: 'gx', t: 'go', data: x }, '*'); } catch (e) { } }; return stop;
}
})();
