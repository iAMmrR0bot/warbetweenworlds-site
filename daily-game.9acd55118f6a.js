/*! DAILYGAME1: the day's one small game, beside Daily War and Daily Horde. Which game it is, its goal and its pay stand in the database; no game is named here. No timer. */
(()=>{
'use strict';
const sb=window.WBW_SB,door=window.WBW_SMALL;if(!sb||!door||!document.createElement('dialog').showModal)return;
const uid=()=>sb.session()?.user?.id||'',$=(q,r=document)=>r.querySelector(q);
const nyDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const keepKey=id=>'wbw-daily-game:'+id;
let who='',now=null,at=0,asked=null,askedFull=false,shot='',shotOf='',full=false,playing='',card;
// What this player may see today: null while there is none (paused, signed out, the game not open to them, another day)
const info=()=>now&&uid()===who&&now.on&&now.day===nyDay()&&door.name(now.game)?now:null;
const left=()=>Math.max(0,now.left-(Date.now()-at)/1000);
function ask(force){
 const id=uid();
 if(id!==who){who=id;tidy();now=null;at=0;asked=null;full=false;if(id)try{const k=JSON.parse(localStorage.getItem(keepKey(id))||'null');if(k&&k.now.day===nyDay()){now=k.now;at=k.at}}catch{}}
 if(!id){paint();return Promise.resolve()}
 if(asked)return askedFull===full?asked:asked.then(()=>ask(true));
 askedFull=full;
 if(!force&&now&&(!now.on||now.day===nyDay())&&Date.now()-at<6e5){paint();return Promise.resolve()}
 return asked=Promise.resolve(sb.rpc('daily_challenge',{p_limit:full?50:3})).then(r=>{
  const d=r&&r.data!==undefined?r.data:r;if(uid()!==id||!d||typeof d.on!=='boolean')return;
  now=d;at=Date.now();try{d.on?localStorage.setItem(keepKey(id),JSON.stringify({now,at})):localStorage.removeItem(keepKey(id))}catch{}
 }).catch(()=>{}).then(()=>{asked=null;paint();if(uid()!==id)return ask()});
}
// ---------- the third tile
function paint(){
 const horde=$('#screen-home .wh-dailies #wh-daily-horde'),row=horde&&horde.parentNode,d=info();let b=$('#wh-daily-game');
 if(!row)return;
 if(!d){if(b)b.remove();row.classList.remove('dg3');shotOf='';if(card?.open)card.close();return}
 if(!b){b=document.createElement('button');b.type='button';b.id='wh-daily-game';b.innerHTML='Daily Challenge<span></span>';b.onclick=openCard}
 if(b.parentNode!==row||b.previousElementSibling!==horde)horde.after(b);
 row.classList.add('dg3');
 const line=d.mine?'Won':d.gold+' gold',s=b.lastChild;if(s.textContent!==line)s.textContent=line;
 if(shotOf!==d.game){const g=shotOf=d.game;door.pic(g,'tile').then(u=>{if(shotOf!==g)return;shot=u;const t=$('#wh-daily-game');if(t&&u)t.style.setProperty('--dg',`url("${u}")`);if(card?.open)paintCard()})}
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
 card.onclick=e=>{if(e.target===card)card.close()};$('.ghost-btn',card).onclick=()=>card.close();$('.gold-btn',card).onclick=go;
 document.body.append(card);
}
function paintCard(){
 const d=info();if(!d)return;const body=$('.body',card),top=el('div','top'),im=el('img'),w=el('div');
 $('.date',card).textContent=new Date(d.day+'T12:00:00Z').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'});
 im.alt='';if(shot)im.src=shot;w.append(name(el('b','',door.name(d.game))),d.about);top.append(im,w);
 const out=[top,kv('Goal',d.goal),d.mine?kv('Today','Won · '+many(d.mine.n,d.unit)):kv('Reward',d.gold+' gold · '+d.xp+' XP, once a day'),kv('Time left today',time(left()))];
 if(d.after&&d.after!==d.game){
  const t=el('div','turns'),day=n=>new Date(Date.parse(d.day+'T12:00:00Z')+n*864e5).toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'});
  for(const [k,label,on] of [[d.before,day(-1)],[d.game,'Today',1],[d.after,day(1)]]){if(!k||!door.name(k))continue;const c=el('div',on?'on':''),p=el('img');p.alt='';door.pic(k,'tile').then(u=>{if(u)p.src=u});c.append(p,el('span','',label),name(el('i','',door.name(k).replace(/^.*: /,''))));t.append(c)}
  if(t.children.length>1)out.push(t);
 }
 const all=el('button','more',full?'Top 3 ›':'All today ›');all.type='button';all.onclick=()=>{full=!full;ask(true)};
 out.push(kv('Today’s board',d.total>3?all:el('b','',d.total?many(d.total,['winner','winners']):'Nobody yet')));
 const list=el('div','lb'),line=(r,n,v,me)=>{const x=el('div',me?'me':'');x.append(el('b','',r),me?el('span','','You'):name(el('span','',n)),el('span','',v));return x};
 const rows=d.rows.slice(0,full?50:3);for(const r of rows)list.append(line(String(r.rank),r.name,many(r.n,d.unit),r.me));
 if(!rows.some(r=>r.me))list.append(line(d.mine?.rank?String(d.mine.rank):'–','',d.mine?many(d.mine.n,d.unit):d.begun?'Not won yet':'Not played',true));
 out.push(list);body.replaceChildren(...out);
 $('.note',card).textContent=d.mine?'Practice only. Your first win stays posted. A new game comes at midnight in New York.':'Try as often as you like until midnight in New York.';
 $('.gold-btn',card).textContent=d.mine?'PLAY AGAIN':d.begun?'CONTINUE':'START';
}
function openCard(){if(!info())return ask(true).then(()=>{if(info())openCard()});if(!card)build();full=false;paintCard();if(!card.open)card.showModal();ask(true)}
// The door keeps every game's saves under this name. The note tells the game that it was opened for the day
const flag=(k,v)=>{const n='wbw-small:'+k+':'+who+':daily';try{v?localStorage.setItem(n,v):localStorage.removeItem(n)}catch{}};
// A note left behind by a closed app must not turn the usual game into the daily
function tidy(){if(!who||$('#wbw-preview.small-view'))return;try{for(const k of Object.keys(localStorage))if(k.startsWith('wbw-small:')&&k.endsWith(':'+who+':daily'))localStorage.removeItem(k)}catch{}}
async function go(){
 if(!info())await ask(true);const d=info();if(!d){card.close();return}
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
