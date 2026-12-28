/*! SEAHOME1: Generals at Sea on Home. Create a Game can start one, and a link says what it is in a browser. Nothing here reads on its own and nothing repeats. */
(()=>{
'use strict';
const S=window.WBW_SEA,$=q=>document.querySelector(q);if(!S?.rooms)return;
const el=(t,a,...k)=>{const e=document.createElement(t);for(const n in a||{})n==='on'?e.addEventListener('click',a[n]):n==='text'?e.textContent=a[n]:e.setAttribute(n,a[n]);e.append(...k.filter(Boolean));return e};
// Choose Your Battle: one more row, only for whoever may open the game
function row(){
 const menu=$('#screen-modes .mode-menu');if(!menu)return;
 let b=$('#btn-sea-new');
 if(!b){b=el('button',{type:'button',class:'mode-row',id:'btn-sea-new','data-mode-note':'',on:()=>S.open({from:'home',start:{make:true}})},el('span',{class:'battle-label',text:'Generals at Sea'}),el('span',{class:'battle-note',text:'1 v 1 or 2 v 2'}));$('#btn-tournament').before(b)}
 b.hidden=!S.available();
}
// The invite: a browser on an iPhone is not the app on its Home Screen, and nothing on the web can send the link there. So the page says what came and where it goes.
const app=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
let card;
function shut(){card?.remove();card=null}
function draw(title,...k){shut();card=el('dialog',{class:'sea-inv ph-no-capture','aria-labelledby':'sea-inv-h'},el('div',{class:'sea-inv-pic','aria-hidden':'true'}),el('h2',{id:'sea-inv-h',text:title}),...k);card.oncancel=shut;document.body.append(card);card.showModal()}
const p=(t,c='')=>el('p',{class:c,text:t}),btn=(t,on,c='')=>el('button',{type:'button',class:c||'ghost-btn',text:t,on});
const short=c=>c.slice(0,3)+' '+c.slice(3,6);
// Signed out. An iPhone's app keeps its own sign-in, so there the code comes first; anywhere else signing in is the way.
const signin=()=>{shut();$('#fd1-go')?.click()};
function out(code){
 if(!S.apple()||app())return draw('You have a challenge',p('Generals at Sea. Sign in or make an account, and it opens.'),btn('Sign in to play',signin,'gold-btn'));
 draw('You have a challenge',p('Generals at Sea. To answer in your app, tap Find a Game and type this code.'),el('b',{class:'sea-inv-code',text:short(code)}),
  btn('Copy the code',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(code.slice(0,6));b.textContent='Copied'}catch{}},'gold-btn'),btn('No app? Play here',signin));
}
// Used up or called off: say so, with a way on
function over(){
 draw('This challenge is over',p('Somebody else took the seat, or it was called off. Any battle you’re in is on Home.'),btn('Done',shut,'gold-btn'),btn('Open Generals at Sea',()=>{shut();S.open({from:'home'})}));
}
function inn(code){
 const say=p('','sea-inv-say'),act=(t,then,c)=>{const b=btn(t,async()=>{const mine=card;b.disabled=true;say.textContent='';try{const r=await S.keep(code);if(card===mine)then(r)}catch(e){if(card!==mine)return;if(S.gone(e))return over();b.disabled=false;say.textContent=S.why(e)}},c);return b};
 draw('You have a challenge',p('Generals at Sea. Play here, or save it and answer in your app.'),
  act('Save it to my app',r=>draw('Saved',p(r.lobby?'It’s an open lobby. In your app, tap Find a Game.':r.in?'You’re in this game. It’s on Home in your app.':'It’s waiting on Home in your app.'),btn('Done',shut,'gold-btn')),'gold-btn'),
  act('Play here',r=>{shut();S.follow(r)}),btn('Not now',shut),say);
}
S.invites({app,out,inn,over});
addEventListener('wbw-sea-ready',row);row();
// Another account, or none: the open invite goes, and the row says what holds now. The door hears it first and answers one turn later, so the row looks one turn after that.
const uid=()=>window.WBW_SB.session()?.user?.id||'';let was=uid();
window.WBW_SB.onAuthChange(()=>{if(uid()!==was){was=uid();shut()}setTimeout(row,0)});
})();
