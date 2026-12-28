/*! DAILYGAME1: the day's one small game, beside Daily War and Daily Horde. Which game it is, its goal and its pay stand in the database. DAILYGAME2: the Arcade's own games play here too, proved by the server. No timer. */
(()=>{
'use strict';
const sb=window.WBW_SB,door=window.WBW_SMALL;if(!sb||!door||!document.createElement('dialog').showModal)return;
const uid=()=>sb.session()?.user?.id||'',$=(q,r=document)=>r.querySelector(q);
const nyDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const keepKey=id=>'wbw-daily-game:'+id;
// ---------- DAILYGAME2, the Arcade's own games: [name, picture]
const SITE={"checkers":["Checkers","am-checkers.e2bc2cd96d42.webp"],"chess":["Chess","am-chess.9c6b1391647a.webp"],"connect4":["Connect Four","am-connect4.1253500e0e86.webp"],"snake":["Snake","am-snake.9d5e582ed0c2.webp"],"leap":["Cheek Bounce","am-leap.4720e97e66d5.webp"]},has=k=>Object.hasOwn(SITE,k);
const nameOf=k=>has(k)?SITE[k][0]:door.name(k),picOf=k=>has(k)?Promise.resolve(SITE[k][1]):door.pic(k,'tile');
let who='',now=null,at=0,asked=null,askedFull=false,shot='',shotOf='',full=false,playing='',card;
// What this player may see today: null while there is none (paused, signed out, the game not open to them, another day)
const info=()=>now&&uid()===who&&now.on&&now.day===nyDay()&&nameOf(now.game)?now:null;
const left=()=>Math.max(0,now.left-(Date.now()-at)/1000);
function ask(force){
 const id=uid();
 if(id!==who){who=id;tidy();now=null;at=0;asked=null;full=false;if(id)try{const k=JSON.parse(localStorage.getItem(keepKey(id))||'null');if(k&&k.now.day===nyDay()){now=k.now;at=k.at}}catch{}}
 if(!id){paint();return Promise.resolve()}
 if(asked)return askedFull===full?asked:asked.then(()=>ask(true));
 askedFull=full;
 if(run&&!busy&&!ended&&!inArcade())run=null;
 if(get(owedKey(id))&&!run&&!sending)send().then(a=>{if(a&&!a.off)ask(true)});
 if(!force&&now&&(!now.on||now.day===nyDay())&&Date.now()-at<6e5){paint();return Promise.resolve()}
 return asked=Promise.resolve(sb.rpc('daily_challenge',{p_limit:full?50:3})).then(r=>{
  const d=r&&r.data!==undefined?r.data:r;if(uid()!==id||!d||typeof d.on!=='boolean')return;
  now=d;at=Date.now();try{d.on?localStorage.setItem(keepKey(id),JSON.stringify({now,at})):localStorage.removeItem(keepKey(id))}catch{}
 }).catch(()=>{}).then(()=>{asked=null;paint();if(uid()!==id)return ask()});
}
// ---------- the third tile
let rowless=null; // the row on Home can come after the day's answer
function paint(){
 const horde=$('#screen-home .wh-dailies #wh-daily-horde'),row=horde&&horde.parentNode,d=info();let b=$('#wh-daily-game');
 if(!row){const home=$('#screen-home');if(home&&!rowless){rowless=new MutationObserver(()=>{if($('.wh-dailies #wh-daily-horde',home)){rowless.disconnect();rowless=null;paint()}});rowless.observe(home,{childList:true,subtree:true})}return}
 if(!d){if(b)b.remove();row.classList.remove('dg3');shotOf='';if(card?.open)card.close();return}
 if(!b){b=document.createElement('button');b.type='button';b.id='wh-daily-game';b.innerHTML='Daily Challenge<span></span>';b.onclick=openCard}
 if(b.parentNode!==row||b.previousElementSibling!==horde)horde.after(b);
 row.classList.add('dg3');
 const line=d.mine?'Won':d.step?d.step+' of '+d.steps+' won':d.gold+' gold',s=b.lastChild;if(s.textContent!==line)s.textContent=line;
 if(shotOf!==d.game){const g=shotOf=d.game;picOf(g).then(u=>{if(shotOf!==g)return;shot=u;const t=$('#wh-daily-game');if(t&&u)t.style.setProperty('--dg',`url("${u}")`);if(card?.open)paintCard()})}
 else if(shot&&!b.style.getPropertyValue('--dg'))b.style.setProperty('--dg',`url("${shot}")`);
 if(card?.open)paintCard();
}
// ---------- the start card, built as Daily War's
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const name=(e)=>{e.setAttribute('data-noi18n','');return e};
const kv=(a,b)=>{const r=el('div','kv');r.append(el('span','',a),typeof b==='string'?el('b','',b):b);return r};
const many=(n,u)=>n+' '+u[n===1?0:1];
const time=s=>{const m=Math.floor(s/60);return Math.floor(m/60)+'h '+m%60+'m'};
function build(){
 card=document.createElement('dialog');card.id='dg1';card.setAttribute('aria-labelledby','dg1-h');
 card.innerHTML='<div class="panel"><h2 class="chiseled" id="dg1-h">DAILY CHALLENGE</h2><div class="date"></div><div class="body"></div><div class="note"></div><div class="btns"><button type="button" class="ghost-btn">BACK</button><button type="button" class="gold-btn">START</button></div></div>';
 card.onclick=e=>{if(e.target===card)card.close()};$('.ghost-btn',card).onclick=()=>card.close();card.addEventListener('close',()=>{if(ended&&run&&!busy)leaveRun()});$('.gold-btn',card).onclick=()=>go();
 document.body.append(card);
}
function paintCard(){
 if(ended)return paintEnd();const d=info();if(!d)return;const body=$('.body',card),top=el('div','top'),im=el('img'),w=el('div');
 $('.date',card).textContent=new Date(d.day+'T12:00:00Z').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'});
 im.alt='';if(shot)im.src=shot;$('h2',card).textContent='DAILY CHALLENGE';w.append(name(el('b','',nameOf(d.game))),d.about);top.append(im,w);
 const out=[top,kv('Goal',d.goal),...(d.step&&!d.mine?[kv('Won so far',d.step+' of '+d.steps+' '+d.word+'s')]:[]),d.mine?kv('Today','Won · '+many(d.mine.n,d.unit)):kv('Reward',d.gold+' gold · '+d.xp+' XP, once a day'),kv('Time left today',time(left()))];
 if(d.after&&d.after!==d.game){
  const t=el('div','turns'),day=n=>new Date(Date.parse(d.day+'T12:00:00Z')+n*864e5).toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'});
  for(const [k,label,on] of [[d.before,day(-1)],[d.game,'Today',1],[d.after,day(1)]]){if(!k||!nameOf(k))continue;const c=el('div',on?'on':''),p=el('img');p.alt='';picOf(k).then(u=>{if(u)p.src=u});c.append(p,el('span','',label),name(el('i','',nameOf(k).replace(/^.*: /,''))));t.append(c)}
  if(t.children.length>1)out.push(t);
 }
 const all=el('button','more',full?'Top 3 ›':'All today ›');all.type='button';all.onclick=()=>{full=!full;ask(true)};
 out.push(kv('Today’s board',d.total>3?all:el('b','',d.total?many(d.total,['winner','winners']):'Nobody yet')));
 const list=el('div','lb'),line=(r,n,v,me)=>{const x=el('div',me?'me':'');x.append(el('b','',r),me?el('span','','You'):name(el('span','',n)),el('span','',v));return x};
 const rows=d.rows.slice(0,full?50:3);for(const r of rows)list.append(line(String(r.rank),r.name,many(r.n,d.unit),r.me));
 if(!rows.some(r=>r.me))list.append(line(d.mine?.rank?String(d.mine.rank):'–','',d.mine?many(d.mine.n,d.unit):d.begun?'Not won yet':'Not played',true));
 out.push(list);body.replaceChildren(...out);
 $('.note',card).textContent=trouble||(d.mine?'Practice only. Your first win stays posted. A new game comes at midnight in New York.':'Try as often as you like until midnight in New York.');
 $('.gold-btn',card).textContent=d.mine?'PLAY AGAIN':d.begun?'CONTINUE':'START';$('.ghost-btn',card).textContent='BACK';
}
function openCard(){if(!info())return ask(true).then(()=>{if(info())openCard()});if(!card)build();full=false;ended=null;trouble='';paintCard();if(!card.open)card.showModal();ask(true)}
// ---------- DAILYGAME2: a run in one of the Arcade's own games
let ended=null,trouble='',run=null,busy=false,sending=null;
const get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}},put=(k,v)=>{try{v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k)}catch{}};
const keptKey=id=>'wbw-daily-kept:'+id,owedKey=id=>'wbw-daily-owed:'+id;
const loads={},load=(src,glob)=>window[glob]?Promise.resolve():loads[src]||=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.async=true;s.onload=ok;s.onerror=()=>{delete loads[src];s.remove();no(Error('load'))};document.head.append(s)});
async function call(body,again){
 const tok=sb.session()?.access_token;if(!tok)throw Error('signed out');
 const r=await fetch(sb.url+'/functions/v1/daily-run?forceFunctionRegion=us-west-2',{method:'POST',headers:{apikey:sb.anonKey,Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(r.status===401&&!again&&sb.refresh){const f=await sb.refresh();if(f&&f.ok)return call(body,true)}
 const j=await r.json().catch(()=>null);if(!r.ok||!j)throw Object.assign(Error(j?.message||'HTTP '+r.status),{status:r.status});return j;
}
// A win is kept on the phone until the server has answered, and sent again whenever Home looks at the day
function send(){
 const id=uid(),o=id&&get(owedKey(id));if(!o)return Promise.resolve(null);
 return sending||=call({op:'won',game:o.game,id:o.id,n:o.n,log:o.log}).then(r=>{if(!r.off)put(owedKey(id));return r},e=>{if(e.status>=400&&e.status<500&&e.status!==401&&e.status!==429){put(owedKey(id));return{bad:true}}return null}).finally(()=>{sending=null});
}
async function won(r,log){
 run=run||r;
 if(!r.id){end({practice:true});return}
 put(owedKey(r.who),{id:r.id,game:r.game,n:r.n,log,day:r.day});put(keptKey(r.who));
 end({wait:true});await sending;const a=await send();if(r!==run)return ask(true);
 end(a&&!a.off?a:{later:true});ask(true);
}
function end(a){ended=a;if(!card)build();paintEnd();if(!card.open)card.showModal()}
const place=n=>{const t=n%100,u=n%10;return n+(t>10&&t<14?'th':u===1?'st':u===2?'nd':u===3?'rd':'th')};
function paintEnd(){
 const a=ended,out=[],b=$('.gold-btn',card);$('h2',card).textContent=a.step?a.step+' OF '+a.steps+' WON':'YOU WON';$('.date',card).textContent=nameOf(run?.game||now?.game||'')||'';
 if(a.gold!==undefined){if(a.gold)out.push(kv('Gold','+'+a.gold));if(a.xp)out.push(kv('XP','+'+a.xp));if(a.n!=null&&now)out.push(kv('Your result',many(a.n,now.unit)));if(a.rank)out.push(kv('Today’s board',place(a.rank)))}
 $('.body',card).replaceChildren(...out);
 $('.note',card).textContent=a.wait?'Checking your win…':a.later?'Your win is saved on this phone. It is sent when you’re back online.':a.practice||a.again?'Practice only. Your first win stays posted.':a.why==='short'?'Too quick to count.':a.old?'Already counted.':a.step?(a.steps-a.step)+' to go.':a.gone||a.bad?'This win couldn’t be counted.':'A new game comes at midnight in New York.';
 b.textContent=a.step&&a.step<a.steps?'NEXT GAME':'PLAY AGAIN';b.disabled=!!a.wait;$('.ghost-btn',card).textContent='HOME';
}
async function arcade(){
 const A=window.WBW_ARCADE_ALERTS;if(!A||!A.home||!A.home())throw Error('arcade');
 await window.WBW_ARCADE_ENSURE();const inst=mountArcade(),host=document.getElementById('arcade-mount');if(!inst||!inst.daily||!host)throw Error('arcade');
 if(!inst.makeRoom())throw Object.assign(Error('words'),{say:'Close the question that is open in Words first.'});
 return{inst,host};
}
const OPEN={
 async run(r){await load('daily-run.562874d77d27.js','WBW_DAILY_RUN');const {inst}=await arcade(),D=window.WBW_DAILY_RUN;
  inst.daily(r.game,{sim:(cab,api)=>cab==='snake'?D.snake(api.createSnakeSim,r.seed,r.setup.goal):D.leap(api.createLeapSim,r.seed,r.setup.goal),won:s=>won(r,s.log()),close:leave,drop:dropped})},
 async board(r){const F=window.WBW_ARCADE_BOARDS.files,C=window.WBW_DUO_CFG,four=r.game==='connect4';
  await Promise.all([four?load(C.connect4,'WBW_CONNECT4'):load(F[r.game],r.game==='chess'?'WBW_CHESS':'WBW_CHECKERS'),four?load(C.ui,'WBW_DUO_UI'):load(F.ui,'WBW_AB_UI')]);
  const {host}=await arcade(),k=get(keptKey(r.who)),mine=k&&k.day===r.day&&k.game===r.game&&k.n===r.n&&k.seed===r.seed?k.state:null;if(mine&&r.id&&k.id)r.id=k.id;
  (four?window.WBW_DUO_UI:window.WBW_AB_UI).open(host,r.game,{daily:{lvl:r.setup.lvl,side:r.game==='chess'?'w':'b',seed:r.seed,state:mine,keep:s=>{if(r.id)put(keptKey(r.who),s&&{id:r.id,day:r.day,game:r.game,n:r.n,seed:r.seed,state:s})},won:m=>won(r,m),close:leave}})}
};
// the Arcade was opened for something else, or closed with its X: the run is over, and nothing moves on the screen
const inArcade=()=>!!$('.ah-ov.ah-arc');
function dropped(){run=null;setTimeout(()=>ask(true),0)}
function leaveRun(){const i=typeof ARCADE_INSTANCE!=='undefined'&&ARCADE_INSTANCE;ended=null;try{window.WBW_AB_UI?.close();window.WBW_DUO_UI?.close();i?.leaveDaily?.()}catch{}if(run)leave()}
function leave(){run=null;window.WBW_ARCADE_ALERTS?.closeHome();ask(true)}
async function begin(){
 if(busy)return;const id=uid(),g=now.game;busy=true;trouble='';$('.gold-btn',card).disabled=true;
 try{
  if(get(owedKey(id)))await send();
  const b=await call({op:'begin',game:g});if(uid()!==id)return;
  if(b.gone){ended=null;card.close();ask(true);return}
  run={...b,who:id,game:g,n:b.step+1};await (g==='snake'||g==='leap'?OPEN.run:OPEN.board)(run);ended=null;card.close();
 }catch(e){run=null;ended=null;trouble=e?.say||'Could not load. Check your connection and try again.';window.WBW_ARCADE_ALERTS?.closeHome();paintCard()}
 finally{busy=false;const b=$('.gold-btn',card);if(b)b.disabled=false}
}
// The door keeps every game's saves under this name. The note tells the game that it was opened for the day
const flag=(k,v)=>{const n='wbw-small:'+k+':'+who+':daily';try{v?localStorage.setItem(n,v):localStorage.removeItem(n)}catch{}};
// A note left behind by a closed app must not turn the usual game into the daily
function tidy(){if(!who||$('#wbw-preview.small-view'))return;try{for(const k of Object.keys(localStorage))if(k.startsWith('wbw-small:')&&k.endsWith(':'+who+':daily'))localStorage.removeItem(k)}catch{}}
async function go(){
 if(!info())await ask(true);const d=info();if(!d){card.close();return}
 if(has(d.game))return begin();
 card.close();flag(d.game,d.day);playing=d.game;if(!door.open(d.game)){flag(d.game);playing=''}
}
addEventListener('wbw-small',e=>{
 if(e.detail?.state==='closed'){const k=e.detail.key;
  // "Try again" on the door closes and opens in one breath: then the note stays
  setTimeout(()=>{if($('#wbw-preview.small-view'))return;if(playing===k){flag(k);playing=''}if(k===now?.game)ask(true)},0)}
 else ask();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ask()});
addEventListener('pageshow',()=>ask());
sb.onAuthChange(()=>setTimeout(ask,0));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>ask(),{once:true});else ask();
})();
