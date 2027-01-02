'use strict'
;(()=>{
const flight=document.body.hasAttribute('data-flight')
const $=id=>document.getElementById(id),sheet=$('sheet'),sb=flight?null:window.WBW_SB
const general=['Bob the Fish','Camel Hand','ConX','General Biosis','GinTommy','Gloop','Glutenunray','Lord Lipstick','Musty','Mr Ick']
const name=i=>i===8?'The Eight':i?general[Art.ids[i]]:'Cue ball'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(id,label,kind='')=>'<button id="'+id+'" class="'+kind+'">'+label+'</button>'
const amount=n=>n?n.toLocaleString()+' Gold':'Free'
const link=id=>location.origin+'/billiards/#'+id
const uid=()=>sb?.getUser()?.id,owner=uid()
let page,mode,room,s,people,angle,power,place,spin,balls,replay,paused=false,epoch=0,busy=false,muted=false,seen=0,noticeTimer,flashTimer,botTimer,read=0,list,chatBusy=false,missing=false
function toast(text){
 clearTimeout(noticeTimer)
 if(sheet.open){let p=$('issue');if(!p){p=document.createElement('p');p.id='issue';p.className='issue';sheet.append(p)}p.textContent=text;return}
 $('notice').textContent=text;$('notice').hidden=false
 noticeTimer=setTimeout(()=>$('notice').hidden=true,2900)
}
function flash(text,ms=1150){
 $('flash').classList.remove('foul');$('flash').textContent=text;$('flash').hidden=false;clearTimeout(flashTimer)
 flashTimer=setTimeout(()=>$('flash').hidden=true,ms)
}
function modal(body,close='Close'){
 if(stroke)release()
 sheet.innerHTML=body+button('dismiss',close)
 $('dismiss').onclick=()=>sheet.close()
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
if(navigator.standalone===true)document.body.classList.add('ios-app')
function screen(next){
 stopNudge()
 if(page==='match'&&next!=='match')clearTable()
 if(next==='match')$('room').replaceChildren()
 stroke=null;locked=false;botAnimation=null;resumeAt=freezeAt=0
 $('venueTitle').textContent=next==='lobby'?(flight?'Flight Mode':'The Rusty Lung'):'Generals Billiards'
 epoch++;read++;page=next;awaitingShot=false;clearTimeout(botTimer);paused=false;busy=false;missing=false
 $('clip').hidden=true;sheet.close();sheet.replaceChildren();$('notice').hidden=true;$('flash').hidden=true
 for(const id of ['match','room','lobby'])$(id).hidden=id!==next
 document.body.classList.toggle('playing',next==='match')
 scrollTo(0,0)
}
let called=-1
const wideTable=()=>matchMedia('(orientation: landscape) and (max-height:550px)').matches
const pocketName=i=>(wideTable()?['bottom left','top left','bottom middle','top middle','bottom right','top right']:['top left','top right','left side','right side','bottom left','bottom right'])[i]
function callPocket(i){
 if(!can()||!Pool.mustCall(s)||place||stroke)return
 called=i;locked=false;$('flash').hidden=true;hud();draw();remember()
}
const houseRules='<p><b>Break.</b> Missing the entire rack is a foul. For a legal break, pocket an object ball or send four different object balls to the rails. The cue ball does not count toward four. An 8 on the break is spotted again.</p>'+
 '<p><b>Solids or stripes?</b> Sink only solids on a legal break and you take solids. Same for stripes. Sink both and you shoot again with the table open. While open, hit either group first. Sink just one group to claim it.</p>'+
 '<p><b>Every shot.</b> Hit your group first. The 8 cannot be hit first until your group is clear, even on an open table. After contact, pocket a ball or send any ball to a rail. A rail before contact or a brass bumper does not count. Sink one of yours legally to keep shooting.</p>'+
 '<p><b>Ball in hand.</b> After any foul, including a miss, wrong first hit, no rail, illegal break or scratch, tap or drag to place the cue ball behind the gold line. Shoot forward. You may hit a ball centered on the line. To hit one behind it first, cross the line and bank back.</p>'+
 '<p><b>Scratch.</b> If you pocket the white ball, you lose the turn. Solids and stripes stay down. You cannot claim a group on that shot.</p>'+
 '<p><b>Finish.</b> Clear your group, then tap a pocket to call it before each shot at the 8. Tap a different pocket to change your call. A legal miss passes the turn. Sink the 8 early, in the wrong pocket or on a foul and you lose.</p>'
function rules(){
 const roster=Art.sprites.slice(1).map((a,i)=>'<div><img src="'+a.toDataURL()+'" alt="">'+(i+1)+' · '+name(i+1)+'</div>').join('')
 modal('<small>The Rusty Lung · House rules</small><h3>Sink your seven. Then the 8.</h3>'+
 '<p><b>Controls.</b> Tap a target or turn the stick. Pull the stick or the bar below the table, then release. Pull farther to hit harder. Slide back to zero to cancel.</p>'+
 (page==='match'&&s?.house!==1?
 '<p>On the break, sink an object ball or send at least four different object balls to the rails. The white ball never counts toward four. An 8 on the break is re-spotted.</p>'+
 '<p><b>2. Pick a side.</b> After the break, the first ball legally sunk assigns solids (1–7) or stripes (9–15). While open, hit either group first. Sink one of yours to keep shooting.</p>'+
 '<p><b>3. Avoid fouls.</b> Hit a legal ball first. Then pocket a ball or send any ball to a rail. A rail before contact or a brass bumper does not count. A miss, a wrong first hit or sinking the white ball (a scratch) is a foul.</p>'+
 '<p>After any foul or illegal break, tap or drag to place the cue ball behind the gold line. Shoot forward. Cross the line before banking back to hit a ball behind it.</p>'+
 '<p><b>4. Finish.</b> Clear your group, then sink the 8 on a separate, legal shot in any pocket. Sink it early or foul while pocketing it and you lose.</p>'+
 '':houseRules)+
 '<details><summary>Shot guide, spin & jumps</summary><p>Tap a ball to aim at its center. Fine-tune with + or −. The ring marks first contact. Gold shows the target’s path and white shows the cue ball’s deflection. Small gold arcs mark your remaining balls. Red warns of a wrong first hit. The guide estimates direction, not distance.</p><p>High contact follows the target. Low draws back. Side spin changes rail rebounds and slightly nudges the first object ball the other way. Set Jump high, then pull to adjust distance. The mint dot estimates touchdown. Check which ball clears before you release. A nearby ball can still block takeoff.</p></details>'+
 '<details><summary>'+(flight?'Flight Mode':'Online, Gold & time limits')+'</summary>'+terms()+'</details><details><summary>Meet the balls</summary><div id="roster">'+roster+'</div></details>','Got it')
}
$('help').onclick=$('rules').onclick=$('how').onclick=rules
const rewards=[10, 20, 30, 30]
const rewardText=n=>n+' Gold · '+n+' XP'
if(owner)$('onlineBonus').textContent='30 XP per win · 30 Gold on first 5 Arcade wins daily'
function terms(){
 if(flight)return '<p>Offline practice stays on this device. No Gold, XP or wagers.</p>'
 return '<p>Legally sink the 8 to earn '+rewardText(rewards[3])+' online. Bot wins pay '+bots.map((name,i)=>name+' ('+rewardText(rewards[i])+')').join(', ')+'. XP has no daily cap. Only the first five eligible Arcade wins per New York day pay win Gold. Wagers settle separately. Pass &amp; Play and offline practice pay no rewards. Sign in before starting a bot game to earn rewards.</p><p>One rack per pairing. Random seats and break order. Lose once and you’re out. In paid games, each entry locks immediately. The champion gets the entire pot.</p><p>Anyone seated can cancel before the start. Unfilled tables expire in 2 hours. Both refund everyone. Once play starts, resigning or missing a 24-hour turn loses the rack. An untouched two-player table expires with a refund. Tournament timeouts advance the opponent.</p>'
}
let receipt=null,recorded=[],ticketTask=null
const award=(op,data)=>sb.rpc('wbw_pool_award',{op,data},AbortSignal.timeout(25000))
function openReward(){
 receipt=null;recorded=[];ticketTask=null
 if(mode!=='bot'||!owner||uid()!==owner)return
 const current=epoch
 ticketTask=award('start',{terrain:practiceMap,tier:bots[skill].toUpperCase()}).then(r=>{
  if(epoch!==current)return
  receipt=r?.id||null
  if(!receipt)toast('Practice only · Rewards unavailable')
  remember()
 }).catch(()=>{if(epoch===current)toast('Practice only · Could not connect for rewards')})
}
async function rewardLine(){
 const el=$('payout')
 if(!el||!owner||uid()!==owner||mode==='local'||s.winner!==seat()||s.msg!=='8-ball pocketed'||s.house!==1)return
 el.hidden=false
 el.textContent='Checking Gold and XP…'
 if(ticketTask&&mode==='bot')await ticketTask
 if(!el.isConnected)return
 const online=mode==='online',id=online?room.rack.id:receipt
 if(!id){el.textContent='Practice · No reward ticket';return}
 try{
  const r=await award(online?'online':'finish',online?{id}:{id,shots:recorded,cloth:s.cloth})
  if(!el.isConnected)return
  el.textContent=r?.status==='paid'?(r.gold?'+'+r.gold+' Gold · ':'')+'+'+r.xp+' XP':r?.status==='capped'?'Daily Arcade reward limit reached':'No Arcade reward for this rack'
 }catch{
  if(!el.isConnected)return
  el.innerHTML=button('retryPay','Check reward again')
  $('retryPay').onclick=rewardLine
 }
}

function local(k){unread=0;paintUnread();mode=k;room=null;start(Pool.rack(practiceMap));openReward();remember()}
function start(state){
 parked=false
 screen('match');winRecorded=false;replay=null
 people=mode==='online'?[room.rack.a,room.rack.b]:mode==='bot'?['You',bots[skill]+' · Bot']:['Player 1','Player 2']
 $('chat').hidden=mode!=='online'
 setShot(state)
}
const seat=()=>mode==='online'?room.rack.seat:mode==='bot'?0:s.side
const mine=()=>s.winner<0&&seat()===s.side
const can=()=>page==='match'&&!paused&&!missing&&mine()
function setShot(next){
 stopNudge()
 stroke=null;locked=false;s=next;Art.setup(s.map,cue,radius());paused=false;missing=false;place=false;spin=[0,0,0];power=s.n?56:90
 balls=s.balls.slice()
 if(s.hand){
  balls[0]=Pool.placement(s)
  place=mine()
 }
 aimFromCue()
 called=-1;pendingShot=null;waitingShot=null
 hud();draw();remember()
 if(s.winner>=0){endCard();return}
 if(!mine()&&mode==='bot')queueBot()
}
function aimFromCue(){
 const [x,y]=balls[0],g=Pool.target(s)
 const dist=p=>Math.hypot(p[0]-x,p[1]-y)
 const p=balls.filter((p,i)=>p&&i&&(!Pool.kitchen(s)||p[1]<=Pool.line)&&(g<0?i!==8:Pool.group(i)===g)).sort((a,b)=>dist(a)-dist(b))[0]
 angle=p?Math.atan2(p[1]-y,p[0]-x):-Math.PI/2
}
function showFoul(){
 if(s.winner>=0)return
 if(!s.hand){
  if(Pool.mustCall(s)&&mine())flash('On the 8 · Tap your pocket',1900)
  else if(s.house===1&&s.n===1&&s.solid<0&&s.msg==='Shoot again')flash('Both groups down · Table open',2200)
  else if(s.solid>=0&&replay?.[0]?.solid===-1){
   const group=s.side===s.solid?'solids':'stripes'
   flash((mode==='local'?people[s.side]:mine()?'You':'Opponent')+' · '+group,2000)
  }
  return
 }
 const reason=Pool.missedBreak(s)?'Foul · Missed the entire rack':s.msg==='Illegal break'?'Illegal break · Pocket one or rail four':s.msg==='Scratch'?'Scratch · White ball pocketed':'Foul · '+s.msg
 const who=mode==='local'?people[s.side]:mine()?'You':'Opponent'
 const kept=Pool.kitchen(s)&&replay?.[0]?.balls.some((p,i)=>i&&i!==8&&p&&!s.balls[i])
 flash(reason+(kept?' · Balls stay down':'')+'\n'+who+' must place behind the gold line and shoot forward',2800)
 $('flash').classList.add('foul')
}
let resumeAt=0,freezeAt=0,botAnimation=null
function botTurn(){return page==='match'&&mode==='bot'&&s?.winner===-1&&s.side===1}
let waitingShot=null
function queueBot(){
 clearTimeout(botTimer)
 if(!document.hidden&&botTurn()&&!paused)botTimer=setTimeout(bot,Math.max(s.hand?2450:1100,resumeAt-performance.now()))
}
function bot(){
 if(!botTurn()||paused||document.hidden)return
 if(sheet.open||performance.now()<resumeAt){botTimer=setTimeout(bot,Math.max(300,resumeAt-performance.now()));return}
 const q=waitingShot||Pool.bot(s,skill);waitingShot=null;shoot(q)
}
function freezeBot(){
 if(!botTurn())return
 clearTimeout(botTimer)
 if(!freezeAt)freezeAt=performance.now()
}
function wakeBot(){
 if(!botTurn()||document.hidden)return
 const time=performance.now()
 resumeAt=time+3000
 if(botAnimation&&freezeAt)botAnimation.delay+=resumeAt-Math.max(freezeAt,botAnimation.hold)
 if(botAnimation)botAnimation.hold=resumeAt
 freezeAt=0
 if(!paused)queueBot()
 flash('Table resumed · '+bots[skill]+' up next',1800)
}
document.addEventListener('visibilitychange',()=>document.hidden?freezeBot():wakeBot())
addEventListener('pagehide',freezeBot)
addEventListener('pageshow',e=>{if(e.persisted)wakeBot()})
function winnerLabel(){
 return mode!=='local'&&s.winner===seat()?'You win':people[s.winner]+' wins'
}
function hud(){
 const g=Pool.target(s),ready=can()
 $('info').classList.remove('warning')
 for(let i=0;i<2;i++){
  const node=$('p'+i),group=s.solid<0?-1:+(s.solid!==i)
  const left=s.balls.filter((b,k)=>b&&k&&Pool.group(k)===group).length
  node.innerHTML=esc(people[i])+(mode==='online'&&i===seat()?' · You':'')+'<span>'+(group<0?'Open table':left?(group?'Stripes':'Solids')+' · '+left+' left':'On the 8')+'</span>'
  node.classList.toggle('active',s.side===i)
  if(i!==s.side&&Pool.missedBreak(s)&&s.winner<0){const label=node.querySelector('span');label.className='break-foul';label.textContent='Foul · Missed rack'}
  if(s.hand&&s.side===i&&s.winner<0)node.querySelector('span').textContent='Behind the line'
 }
 const goal=g===2?'Sink the 8':g<0?'Hit either group':g?'Hit stripes first':'Hit solids first'
 let hint=!s.n?'Break · Pocket one or rail four':place?'Tap or drag behind the gold line':goal
 if(mode==='local'&&s.n&&!place)hint=people[s.side]+' · '+hint
 if(s.map&&s.n&&mine()&&!place&&!s.hand)hint=(s.map===1?'Wind →':'Slope ↙')+' · '+(s.n?goal:'Break')
 if(!mine())hint=people[s.side]+(mode==='bot'?' is lining up a shot…':' to shoot')
 if(s.hand&&!place&&s.winner<0){
  const reason=Pool.missedBreak(s)?'Missed rack':s.msg==='Missed all balls'?'Miss':s.msg==='No rail after contact'?'No rail':s.msg==='Wrong ball first'?'Wrong ball':s.msg
  hint=mine()?'Shoot forward · Move cue to reposition':reason+' · Opponent places behind line'
 }
 if(ready&&!place&&Pool.mustCall(s))hint=called<0?'Call the 8 · Tap a pocket':('8 → '+pocketName(called)+' · Tap another to change')
 if(s.winner>=0)hint=winnerLabel()
 $('info').dataset.hint=missing?'Reconnecting · Checking last shot…':paused?'Balls in motion…':hint
 for(const id of ['minus','plus','stroke','spin'])$(id).disabled=!ready||place
 $('stroke').disabled=!ready||place||Pool.mustCall(s)&&called<0;meter()
 $('how').hidden=mode==='online'&&s.hand&&ready
 $('hand').hidden=!s.hand||!ready;$('hand').textContent=place?'Use spot':'Move cue'
 $('hand').setAttribute('aria-label',place?'Use the highlighted cue ball position':'Move cue ball')
 $('spin').textContent=spin[2]?'Jump':spin[0]||spin[1]?'◉ Spin':'◉ Spin & jump'
 $('spin').classList.toggle('tuned',spin.some(Boolean))
 $('spin').setAttribute('aria-label','Spin and jump · '+(spin[0]||0)+' horizontal, '+(spin[1]||0)+' vertical, '+(spin[2]||0)+' jump')

}
// The meter measures cue pull. Map it once to a server shot in thousandths.
// Keep full breaks intact and give position play more room in the middle.
function cuePower(pull){
 const t=pull/100
 return Math.max(1,Math.round(1000*t*(.55+.1*t+.35*t*t)))/10
}
const guide=(wind=0)=>({state:s,angle,modern:s.house===1,call:Pool.mustCall(s)?called:null,kitchen:Pool.kitchen(s),opening:!s.n,teach:!s.n&&!stroke&&!locked,locked,turning:stroke?.kind==="turn",power:cuePower(stroke?.travel||power),place,target:Pool.target(s),jump:spin[2],tip:spin,wind,drawback:stroke?.travel||0})
function draw(){
 if(page!=='match'||paused)return
 meter()
 const preview=place&&stroke?.preview
 const contact=Art.draw(preview?[preview,...balls.slice(1)]:balls,can()?guide():null)
 const info=$('info')
 const wrong=contact&&!contact.ok
 info.classList.remove('clearJump')
 info.classList.toggle('warning',!!wrong)
 if(stroke?.travel&&!s.n&&stroke.travel<55&&!wrong)info.textContent='Break · Sink one or rail four'
 if(contact?.short&&stroke?.travel&&!wrong)info.textContent=s.n?'Too soft to reach · Pull farther':'Short of rack · Pull farther'
 if(Pool.mustCall(s)&&called<0&&!place&&can()){info.textContent='Call the 8 · Tap a pocket';return}
 if(contact?.jumpInfo&&!contact.zone){
  const j=contact.jumpInfo
  const tip=j.cleared.length?'Clears '+j.cleared.join(', '):j.short?'Low hop':j.clipped?'Clips '+j.clipped:'Jump'
  const next=contact.hit?' · '+contact.hit+' first':''
  info.classList.toggle('clearJump',!wrong&&j.cleared.length>0)
  info.textContent=contact.hit&&wrong?'Foul risk · '+tip+next:tip+next+(stroke?.travel?'':' · Pull to adjust')
  return
 }
 if(wrong){
  const g=Pool.target(s)
  const need=g<0?'a solid or stripe':g===2?'the 8':g?'stripes':'solids'
  if(contact.zone){info.textContent='Shoot forward · Cross the gold line first';return}
  info.textContent='Foul risk · '+contact.hit+' first. Aim for '+need+'.'
 }
}
Art.ready.then(draw)
// A turn can become a pull in one touch. Only a deliberate release fires.
let stroke=null,locked=false
const radius=()=>s?.radius||12
const span=90
function nearEdge(){
 const rect=$('table').getBoundingClientRect(),wide=$('table').width>1500
 const [x,y]=balls[0],k=rect.width/(wide?768:408)
 const u=(wide?y+24:x+24)*k,v=(wide?384-x:y+24)*k
 const d=span+Math.max(43,(radius()+28)*k)
 const endX=u-d*(wide?Math.sin(angle):Math.cos(angle))
 const endY=v-d*(wide?-Math.cos(angle):Math.sin(angle))
 return endX<12||endY<12||endX>rect.width-12||endY>rect.height-12
}
function meter(){
 const bar=$('stroke'),ready=can()&&!place
 const travel=stroke?.travel||0
 const edge=ready&&!travel&&nearEdge()
 const toggle=$('aimLock')
 toggle.disabled=!ready||!!stroke
 toggle.textContent=locked?'Re-aim':'Lock aim'
 toggle.setAttribute('aria-pressed',String(locked))
 bar.style.setProperty('--back',travel+'%')
 bar.style.setProperty('--peak',travel+'%')
 bar.classList.toggle('loaded',!!travel)
 bar.classList.toggle('full',travel===100)
 bar.classList.toggle('edge',edge)
 $('reading').textContent=travel?(travel===100?'MAX ':'')+travel+'%':''
 $('coach').textContent=!ready?'':Pool.mustCall(s)&&called<0?'Call your pocket':stroke?.kind==='keys'?'Enter to shoot':travel?'Lift to shoot':edge?'← Pull here':'← Pull & release'
 const info=$('info')
 info.textContent=!ready?info.dataset.hint:travel?(stroke.kind==='keys'?'Esc to cancel':stroke.table?'Sweep to re-aim · Zero cancels':'Return to zero to cancel'):stroke?.kind==='turn'?(stroke.cue?'Aiming · Pull back to shoot':'Aiming · Lift to keep this line'):locked?'Pull anywhere · Sweep to re-aim':info.dataset.hint
}
function release(){
 stopNudge()
 stroke=null
 if(page==='match')draw()
}
function commitPull(a){
 if(a!==stroke||!a.travel||a.tag!==epoch||!can()||!(a.kind==='pull'||a.kind==='keys')||place||sheet.open||document.hidden)return release()
 stroke=null
 strike(a.travel,a.line)
}
function track(e,kind){
 const el=e.currentTarget
 const a=stroke={id:e.pointerId,kind,tag:epoch,line:angle,travel:0}
 el.setPointerCapture(a.id)
 const active=ev=>a===stroke&&ev.pointerId===a.id&&a.tag===epoch&&can()&&!sheet.open
 el.onpointercancel=el.onlostpointercapture=ev=>{if(stroke===a&&ev.pointerId===a.id)release()}
 el.onpointerup=ev=>{
  if(!active(ev))return
  // Some short touch drags arrive as down and up, with no move in between.
  // Process their turn, but never let a lift initiate a pull.
  // Keep the angle last painted during the drag. Lift coordinates jitter on phones.
  if(a.kind==='turn'&&!a.moved&&a.finishTurn&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)>=8)a.finishTurn(ev)
  if(a.kind==='pull'){
   // The last sample can cancel power or finish a turn, never start a shot.
   if(a.travel&&a.stillPulled(ev))return commitPull(a)
   return release()
  }
  if(kind==='turn'&&a.tapLine!=null&&!a.moved&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<5){
   locked=false
   angle=a.tapLine
  }
  if(kind==='place'&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)>=5)a.finishPlace(ev)
  if(kind==='place'&&a.valid){
   balls[0]=a.preview
   place=false
   aimFromCue()
   remember()
  }
  if(kind==='place'&&!a.valid)flash(Pool.kitchen(s)?'Choose clear felt behind the gold line':'Choose a clear spot')
  stroke=null;hud();draw()
 }
 return {a,el,active}
}
function charge(a,dist,length){
 a.kind='pull'
 a.travel=dist<10?0:Math.min(100,Math.round(100*(dist-6)/(length-6)))
 if(a.travel===100&&!a.full){
  a.full=true
  if(Sfx.on&&navigator.vibrate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate(7)
 }
 draw()
}
$('stroke').onpointerdown=e=>{
 if(!can()||stroke||place||!e.isPrimary||e.button!==0||sheet.open)return
 $('flash').hidden=true
 const {a,el,active}=track(e,'pull')
 const length=Math.min(span,el.clientWidth*.53)
 a.stillPulled=ev=>e.clientX-ev.clientX>=10
 el.onpointermove=ev=>{
  if(active(ev))charge(a,e.clientX-ev.clientX,length)
 }
}
$('stroke').onkeydown=e=>{
 if(!can()||place||stroke&&stroke.kind!=='keys')return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault()
  const travel=Math.max(0,Math.min(100,(stroke?.travel||0)+(e.key==='ArrowLeft'?10:-10)))
  stroke=travel?{kind:'keys',travel,line:angle,tag:epoch}:null;draw()
 }
 if(e.key==='Enter'&&stroke){e.preventDefault();commitPull(stroke)}
 if(e.key==='Escape')release()
}
$('stroke').onblur=()=>{if(stroke?.kind==='keys')release()}
addEventListener('blur',release)
addEventListener('resize',release)
document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
$('aimLock').onclick=()=>{if(can()&&!place&&!stroke){locked=!locked;draw()}}
function togglePlacement(){
 if(!can()||stroke||!s.hand||sheet.open)return
 $('flash').hidden=true;locked=false;place=!place;hud();draw();remember()
}
// Touch browsers may suppress click after a table drag. Handle the
// release once and keep synthesized keyboard clicks accessible.
let handPress=null
$('hand').onpointerdown=e=>{
 if(e.isPrimary&&e.button===0)handPress={id:e.pointerId,x:e.clientX,y:e.clientY,tag:epoch}
}
$('hand').onpointercancel=()=>{handPress=null}
$('hand').onpointerup=e=>{
 const p=handPress;handPress=null
 if(p&&p.tag===epoch&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<12)togglePlacement()
}
$('hand').onclick=e=>{if(!e.detail||!window.PointerEvent)togglePlacement()}
// Single active hold across both buttons. Never depend on lost capture alone.
let held=null
function stopNudge(e){
 if(!held||e?.pointerId!=null&&held.id!==e.pointerId)return
 const h=held;held=null
 clearTimeout(h.timer);h.el.classList.remove('held')
 if(h.el.hasPointerCapture(h.id))h.el.releasePointerCapture(h.id)
}
function nudge(d){
 if(!can()||stroke||place||sheet.open||document.hidden){stopNudge();return}
 angle+=d*.0028;draw()
}
const surface=$('match')
for(const type of ['selectstart','contextmenu','dragstart'])surface.addEventListener(type,e=>e.preventDefault())
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,stopNudge,true)
window.addEventListener('pagehide',()=>stopNudge())
window.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return
 stopNudge()
 if(page!=='match'||!surface.contains(e.target))return
 const sel=window.getSelection()
 if(sel&&!sel.isCollapsed&&surface.contains(sel.anchorNode))sel.removeAllRanges()
 if(stroke&&stroke.kind!=='keys')release()
},true)
for(const [id,d] of [['minus',-1],['plus',1]]){
 const el=$(id)
 el.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!can()||stroke||place||sheet.open)return
  e.preventDefault()
  const h=held={el,id:e.pointerId,tag:epoch}
  try{el.setPointerCapture(h.id)}catch{held=null;nudge(d);return}
  el.classList.add('held');nudge(d)
  function repeat(){
   if(held!==h)return
   if(h.tag!==epoch||!el.hasPointerCapture(h.id))return stopNudge()
   nudge(d)
   if(held===h)h.timer=setTimeout(repeat,42)
  }
  h.timer=setTimeout(repeat,340)
 }
 el.onpointermove=e=>{
  if(held?.el!==el||e.pointerId!==held.id)return
  const r=el.getBoundingClientRect()
  if(!e.buttons||e.clientX<r.left-10||e.clientX>r.right+10||e.clientY<r.top-10||e.clientY>r.bottom+10)stopNudge(e)
 }
 el.onclick=e=>{if(e.detail===0&&!e.pointerType)nudge(d)}
}
function grabTable(e){
 if(!can()||!e.isPrimary||e.button!==0||sheet.open)return
 if($('flash').classList.contains('foul'))$('flash').hidden=true
 // A fresh primary touch supersedes an unfinished touch after an
 // interrupted lift. Secondary touches must never take over the cue.
 if(stroke){
  if(e.pointerType!=='touch'||stroke.kind==='keys')return
  release()
 }
 if(!place&&Pool.mustCall(s)){
  const [x,y]=Art.point(e)
  const hit=Pool.holes.findIndex(([u,v])=>Math.hypot(x-u,y-v)<29)
  if(hit>=0){callPocket(hit);return}
 }
 const {a,el,active}=track(e,place?'place':'turn')
 a.table=true
 const [cx,cy]=balls[0],[sx,sy]=Art.point(e)
 const table=$('table')
 const scale=table.getBoundingClientRect().width/(table.width>1500?768:408)
 const rx=sx-cx,ry=sy-cy
 const onBall=Math.hypot(rx,ry)<=radius()+2
 const near=balls.find((p,i)=>p&&i&&Math.hypot(sx-p[0],sy-p[1])<=radius()+2)
 // Hit test the visible shaft with a thumb-sized margin in screen pixels.
 const depth=-rx*Math.cos(angle)-ry*Math.sin(angle)
 const offset=Math.abs(rx*Math.sin(angle)-ry*Math.cos(angle))*scale
 const shaft=!near&&depth>0&&depth<=radius()+308&&offset<=Math.min(19,depth*scale*.27)
 // Stick and target are opposite ends of the same line. Pick one on
 // contact and keep it through the drag, even past a right angle.
 // With ball in hand the initial line is automatic. A tap on the
 // shaft can target the opposite rail, but a pull still uses the stick.
 // A drag from the white ball itself only aims during free placement.
 const rear=!s.hand&&!near&&depth>0
 a.cue=onBall?!s.hand:shaft
 if(s.hand&&onBall&&!place)locked=false
 if(!onBall&&(s.hand||(!a.cue&&(!locked||near)))){
  const [tx,ty]=near||[sx,sy]
  a.tapLine=Math.atan2(ty-cy,tx-cx)
 }
 // Keep steering and power in one gesture. Measure from the last steering
 // point, so a pull can give control back without a lift or a new capture.
 let zx=sx,zy=sy,peak=0
 function project(x,y){
  const dx=(zx-x)*scale,dy=(zy-y)*scale
  const c=Math.cos(a.line),s=Math.sin(a.line)
  return [dx*c+dy*s,Math.abs(dx*s-dy*c)]
 }
 // Tolerate more wobble on hard shots. A sideways sweep beyond that
 // margin cancels power, even if the finger is still behind the cue.
 function sweeping(back,side){
  const margin=locked?Math.max(26,peak*.72):Math.min(38,Math.max(19,6+peak*.56))
  return side>margin&&side>back*.5
 }
 a.stillPulled=ev=>{
  const [back,side]=project(...Art.point(ev))
  if(sweeping(back,side)){point(ev);return false}
  return back>=10
 }
 function steer(x,y){
  a.kind='turn';a.travel=0;a.full=false;peak=0
  a.line=angle;zx=x;zy=y
  draw()
 }
 function point(ev,finishing=false){
  if(!active(ev))return
  let [x,y]=Art.point(ev)
  if(place){
   x=Math.round(x);y=Math.round(y)
   a.valid=Pool.canPlace(s,x,y)
   if(a.valid){a.preview=[x,y];$('flash').hidden=true}else a.preview=null
   draw()
   return
  }
  if(ev===e){draw();return}
  const [back,side]=project(x,y)
  if(Math.hypot(back,side)<(a.moved ? 1.15 : a.cue ? 1.5 : 3)&&a.kind!=='pull')return
  a.moved=true
  if(a.kind==='pull'){
   if(!sweeping(back,side)){
    if(back>=10){
     peak=Math.max(peak,Math.min(span,back))
     return charge(a,back,span)
    }
    // Zero is neutral. Keep the angle and let the next movement steer.
    return steer(x,y)
   }
  }else if(locked||a.cue){
   // Extra direction tolerance on a fresh pull. During a turn a
   // straighter draw is required to distinguish the tail of an arc.
   const tolerance=locked ? .55 : a.turned ? .09 : .35
   if(back>0&&side<=Math.min(back,Math.max(2.5,back*tolerance))){
    if(!finishing&&back>=(locked?10:14)){
     a.drew=true
     peak=Math.min(span,back)
     charge(a,back,span)
    }
    return
   }
   if(locked&&side<9)return
  }
  locked=false
  if(!a.cue&&!onBall&&!a.drew){
   // A new touch on open cloth sets an absolute direction. Measuring
   // just the change in polar angle lost straight drags after a lift.
   if(Math.hypot(x-cx,y-cy)*scale<12)return
   angle=rear?Math.atan2(cy-y,cx-x):Math.atan2(y-cy,x-cx)
  }else if(onBall&&!a.drew){
   if(Math.hypot(x-cx,y-cy)*scale<18)return
   angle=Math.atan2(y-cy,x-cx)
   a.cue=false
  }else if(onBall){
   // A draw started on the ball has no initial arc radius. Use a
   // virtual handle behind it to keep the turn smooth through zero.
   const lateral=((x-zx)*Math.sin(angle)-(y-zy)*Math.cos(angle))*scale
   angle+=Math.atan2(lateral,56+Math.max(0,back))
  }else{
   // Integrate the signed arc, damping turns through the center so
   // passing over the white ball cannot flip the stick through 180°.
   const u=zx-cx,v=zy-cy,h=x-cx,k=y-cy
   const cross=u*k-v*h,dot=u*h+v*k
   const minRadius=22/scale
   angle+=Math.hypot(u,v)<minRadius||Math.hypot(h,k)<minRadius||dot<0
    ?cross/Math.max(minRadius*minRadius,Math.hypot(u,v)*Math.hypot(h,k))
    :Math.atan2(cross,dot)
  }
  a.turned=true
  steer(x,y)
 }
 if(place)a.finishPlace=point
 else a.finishTurn=ev=>point(ev,true)
 el.onpointermove=point;point(e)
}
$('table').onpointerdown=grabTable
// Include the strip beside the rails on tall and narrow displays.
$('felt').onpointerdown=e=>{
 if(e.target===e.currentTarget&&!place)grabTable(e)
}
// Mobile browsers may suppress the compatibility click after a long press.
let spinPress=null
$('spin').onpointerdown=e=>{
 if(e.isPrimary&&e.button===0)spinPress={id:e.pointerId,x:e.clientX,y:e.clientY}
}
$('spin').onpointercancel=()=>{spinPress=null}
$('spin').onpointerup=e=>{
 const a=spinPress;spinPress=null
 if(e.pointerType==='touch'&&a&&a.id===e.pointerId&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<10)openSpin()
}
$('spin').onclick=openSpin
function openSpin(){
 if(sheet.open)return
 if(!can())return
 let [x,y,h]=spin
 modal('<small>Strike point</small><h3 id="readout"></h3><p>Drag the dot. High follows, low draws back. Left or right changes the rail bounce.</p><div id="contact" aria-label="Cue ball strike point"><span id="tip"></span></div><label>Jump <output id="height"></output><input type="range" id="lift" min="0" max="100" value="'+h+'"></label><p id="jumpTip"></p>'+button('apply','Set shot','gold')+button('zero','Center & reset'),'Cancel')
 function show(){
  $('tip').style.left=50+x*.42+'%';$('tip').style.top=50-y*.42+'%'
  $('readout').textContent=[y>5?'Follow':y< -5?'Draw':'',x>5?'Right':x< -5?'Left':''].filter(Boolean).join(' · ')||'Center'
  if(x||y)$('readout').textContent+=' · '+Math.round(Math.hypot(x,y))+'%'
  $('height').textContent=h?h+'%':'Off'
  $('jumpTip').textContent=!h?(y< -5?'A firm, low hit keeps backspin longer.':y>5?'The cue ball rolls forward after contact.':Math.abs(x)>5?'Watch the angle off the cushion.':'Center is a good place to start.'):Pool.height(Math.floor(Pool.jumpTicks(1000,h,s.cloth===2)/2),Pool.jumpTicks(1000,h,s.cloth===2))<radius()*2?'Low hop. Raise Jump to clear a full ball.':'Jump sets height. Pull for distance. Watch the mint landing dot and clearance hint before releasing.'
 }
 const el=$('contact')
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);el.onpointermove(e)}
 el.onpointermove=e=>{
  if(!el.hasPointerCapture(e.pointerId))return
  const r=el.getBoundingClientRect(),a=(e.clientX-r.left-r.width/2)/(.42*r.width),b=(r.top+r.height/2-e.clientY)/(.42*r.height)
  const k=100/Math.max(1,Math.hypot(a,b))
  x=Math.round(a*k);y=Math.round(b*k)
  if(x*x+y*y>10000){if(Math.abs(x)>Math.abs(y))x-=Math.sign(x);else y-=Math.sign(y)}
  if(Math.abs(x)<6)x=0
  if(Math.abs(y)<6)y=0
  show()
 }
 $('lift').oninput=e=>{h=+e.target.value;show()}
 $('zero').onclick=()=>{x=y=h=0;$('lift').value=0;show()}
 $('apply').onclick=()=>{spin=[x,y,h];sheet.close();hud();draw()};show()
}
function strike(strength,line){
 power=strength
 if(!can())return
 if(place){place=false;hud();draw();return}
 shoot([Math.round(Math.atan2(Math.sin(line),Math.cos(line))*1e5),Math.round(cuePower(strength)*10),...balls[0].map(Math.round),...spin],strength)
}
function animate(before,q,review=false,travel){
 const token=epoch,sim=Pool.fire(before,q,review||travel==null&&mode==='online'),start=performance.now(),falls=[],sunk=[]
 // Keep each ball's travel in table coordinates, independent of frame rate.
 const rolls=[],phase=sim.a.map(()=>0),previous=sim.a.map(p=>p&&p.slice())
 function rollStep(){
  for(let i=0;i<sim.a.length;i++){
   const p=sim.a[i],last=previous[i]
   if(!p||!last){rolls[i]=null;continue}
   const dx=p[0]-last[0],dy=p[1]-last[1],dist=Math.hypot(dx,dy)
   if(dist>.0001){
    phase[i]+=dist/radius()
    rolls[i]=[Math.atan2(dy,dx),phase[i]]
   }else rolls[i]=null
   last[0]=p[0];last[1]=p[1]
  }
 }
 const orient=r=>$('table').width>1500?r.map(v=>v&&[v[0]+Math.PI/2,v[1]]):r
 const computer=!review&&mode==='bot'&&before.side===1
 const move=before.hand&&travel==null?Math.hypot(q[2]-balls[0][0],q[3]-balls[0][1])>1?720:0:0
 const remote=mode==='online'&&!review&&before.side!==seat()
 const windup=travel!=null?55+travel*.28:q.length===8?1450:remote?1120:computer?830:240
 const timing={delay:0,hold:0}
 let lastFrame=0,visibleTime=0
 if(computer)botAnimation=timing
 let ticks=0,hit=false
 const flight=Pool.jumpTicks(q[1],q[6]||0,before.cloth===2)
 const slow=flight&&!matchMedia('(prefers-reduced-motion: reduce)').matches ? .8 : 0
 const film=[],highlights=[]
 const record=()=>({t:ticks,a:sim.a.map(p=>p&&p.slice()),z:sim.z,roll:rolls.slice()})
 if(!review)film.push(record())
 paused=true;hud()
 if(remote)$('info').textContent=people[before.side]+' · Shot '+(before.n+1)
 if(q.length===8)flash('8 ball · '+pocketName(q[7]),move+windup+550)
 const aim={state:before,modern:before.house===1,call:q[7],kitchen:Pool.kitchen(before),opening:!before.n,angle:q[0]/1e5,power:q[1]/10,wind:0,jump:q[6]||0,tip:q.slice(4),target:Pool.target(before)}
 return new Promise(resolve=>{
  function frame(now){
   if(epoch!==token){volume(.18);return resolve(null)}
   if(computer&&(document.hidden||freezeAt||now<timing.hold)){requestAnimationFrame(frame);return}
   // Advance an opponent's stroke only on visible frames. Restoring a
   // suspended tab or closing chat must never skip the actual contact.
   if(remote){
    if(document.hidden||sheet.open){lastFrame=0;requestAnimationFrame(frame);return}
    if(lastFrame)visibleTime+=Math.min(70,now-lastFrame)
    lastFrame=now
   }
   const elapsed=(remote?visibleTime:now-start)-windup-move-timing.delay
   if(move&&elapsed< -windup){
    const k=Math.max(0,Math.min(1,(elapsed+windup+move)/move)),a=sim.a.slice()
    a[0]=k<.48?balls[0]:sim.a[0]
    Art.draw(a,{...aim,place:true},Math.sin(k*Math.PI)*25)
    requestAnimationFrame(frame);return
   }
   if(elapsed<0){
    const t=Math.max(0,1+elapsed/windup)
    // Show the bot drawing the cue before the shorter forward stroke.
    aim.wind=computer||remote?Math.max(0,(t-.68)/.32)**2:t**3
    aim.drawback=computer||remote?aim.power*Math.min(1,t/.58):travel??aim.power
    Art.draw(sim.a,aim);requestAnimationFrame(frame);return
   }
   if(!hit){hit=true;volume(.064);Sfx.hit(4,q[1]/145,sim.a[0][0])}
   let done=false,step=0
   const targetTicks=elapsed*.30
   while(ticks+Math.min(ticks,flight)*slow<targetTicks&&step<20&&!done){
    done=sim.step();ticks++;step++;rollStep()
    for(const [i,k,v,x,y] of sim.events){
     Sfx.hit(k,v,x,step*(ticks<flight?1+slow:1)/300)
     if(k===1){
      if(i){
       sunk.push(name(i))
       if(!review)highlights.push({i,x,y,t:ticks,frames:film.slice()})
      }
      const [u,w]=Pool.holes.find(([u,w])=>Math.hypot(x-u,y-w)<radius()+10)||[x,y]
      falls.push({i,x,y,u,w,at:now})
      if(!review)flash(!i?'Scratch!':sunk.length>1?sunk.length+' down!':name(i)+' down!')
     }
    }
    if(!review&&ticks%3===0){
     film.push(record())
     if(film.length>49)film.shift()
    }
    sim.events.length=0
   }
   const drop=falls.map(a=>{const t=Math.min(1,(now-a.at)/155);return [a.i,a.x+(a.u-a.x)*t,a.y+(a.w-a.y)*t,t]}).filter(a=>a[3]<1)
   Art.draw(sim.a,q.length===8?{mark:q[7]}:null,sim.z,drop,orient(rolls))
   if(done&&!drop.length){
    volume(.18)
    if(computer)botAnimation=null
    const result=sim.finish()
    const title=result.winner===before.side?'Lights out!':sunk.length>2?sunk.length+' down!':sunk.length===2?'Double trouble':sunk.length&&q[6]>70?'Air superiority':sunk.length&&Math.abs(q[5])>75?'English lesson':''
    if(highlights.length&&!review&&title&&(!result.hand||sunk.length>=2)&&(result.winner!==1-before.side||sunk.length>=2)&&!sheet.open&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     const clip=$('clip')
     $('cliptitle').textContent=title
     $('cliptext').textContent=sunk.join('  ◆  ')
     clip.hidden=false
     let ended=false
     const footage=$('footage'),ctx=footage.getContext('2d'),when=performance.now()
     const horiz=$('table').width>1500
     const segment=highlights.length>1?1170:1650
     let last=-1,dropHit=false
     function end(){
      if(ended)return
      ended=true;clip.onclick=null
      if(token===epoch){clip.hidden=true;Art.draw(result.balls,null)}
      resolve(result)
     }
     function take(now){
      if(ended)return
      const index=Math.max(0,Math.floor((now-when)/segment)),focus=highlights[index]
      if(token!==epoch||!focus||sheet.open||horiz!==($('table').width>1500))return end()
      if(index!==last){
       dropHit=false;last=index
       $('cliptext').textContent=(highlights.length>1?(index+1)+' / '+highlights.length+'  ·  ':'')+focus.i+'  ·  '+name(focus.i)
      }
      const t=Math.max(0,(now-when)/segment-index)
      const frames=focus.frames,f=frames[Math.min(frames.length-1,Math.floor(t/.78*frames.length))]
      const [hx,hy]=Pool.holes.find(([u,v])=>Math.hypot(u-focus.x,v-focus.y)<radius()+10)||[focus.x,focus.y]
      const fall=Math.min(1,Math.max(0,(t-.78)/.16))
      const [x,y]=t<.78?(f.a[focus.i]||[focus.x,focus.y]):[focus.x+(hx-focus.x)*fall,focus.y+(hy-focus.y)*fall]
      const a=f.a.slice(),drops=[]
      if(t>=.78){a[focus.i]=null;drops.push([focus.i,x,y,fall])}
      Art.draw(a,null,f.z,drops,orient(f.roll))
      const scale=1-.2*t,xx=horiz?y+24:x+24,yy=horiz?384-x:y+24
      const cx=Math.max(108*scale,Math.min((horiz?768:408)-108*scale,xx))
      const cy=Math.max(89*scale,Math.min((horiz?408:768)-89*scale,yy))
      ctx.drawImage($('table'),3*(cx-108*scale),3*(cy-89*scale),648*scale,534*scale,0,0,648,534)
      if(fall>0&&!dropHit){Sfx.hit(1,3,focus.x);dropHit=true}
      requestAnimationFrame(take)
     }
     clip.onclick=end;requestAnimationFrame(take)
    }else resolve(result)
    return
   }
   requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
 })
}
async function shoot(q,travel){
 if(Pool.mustCall(s)&&q.length===7){
  if(called<0){hud();draw();flash('Tap a pocket for the 8 first');return}
  q=[...q,called]
 }
 if(Pool.kitchen(s)&&Pool.opening(s,q)<0){
  hud();draw();flash('Shoot forward · Cross the line before hitting a ball inside',2400)
  return
 }
 const tag=epoch,before=s,online=mode==='online'
 if(!online){pendingShot=q;remember()}
 read++;replay=[s,q]
 const result=online?rpc('shoot',rackArgs(q)).catch(()=>null):null
 const next=await animate(s,q,false,travel)
 if(epoch!==tag||!next)return
 if(online){
  $('info').classList.remove('warning');$('info').textContent='Confirming shot…'
  const r=await result
  if(epoch!==tag)return
  paused=false
  if(!r){awaitingShot=true;missing=true;hud();poll();return}
  receive(r,true)
 }else{if(mode==='bot'&&!flight)recorded.push(q);setShot(next);showFoul()}
}
function playBack(){
 if(!replay||paused)return
 sheet.close();clearTimeout(botTimer);const tag=epoch;read++
 animate(...replay,true).then(()=>{if(tag!==epoch)return;paused=false;hud();draw();if(s.winner>=0)endCard();else{if(Pool.missedBreak(s))showFoul();if(mode==='bot'&&!mine())queueBot()}})
}
// A rematch is always a new rack. The previous result and its replay stay intact.
function rematchControls(r){
 const offer=r?.rematch
 if(!offer||!r.mine||r.state!=='won'||r.cap!==2)return ''
 const who=esc(offer.opponent),fee=r.stake?amount(r.stake)+' each':'No Wager'
 switch(offer.status){
 case 'available':return button('rematch','Rematch','gold')+'<p class="fine">Invite '+who+' · '+fee+'</p>'
 case 'sent':return '<p>Waiting for '+who+' · '+fee+'<br>Expires '+date(offer.expires)+'</p>'+button('stopRematch','Cancel request')
 case 'incoming':return '<p>'+who+' wants a rematch · '+fee+'<br>Expires '+date(offer.expires)+'</p>'+button('rematch','Accept rematch','gold')+button('stopRematch','Decline')
 case 'ready':return button('rematch','Open rematch','gold')
 default:return ''
 }
}
function bindRematch(container){
 const r=room,offer=r?.rematch
 const main=container.querySelector('#rematch'),stop=container.querySelector('#stopRematch')
 if(stop)stop.onclick=()=>act('rematch_stop',{id:r.id})
 if(main)main.onclick=()=>{
  if(offer.status==='ready')return act('watch',{id:offer.id,rematchPlay:true})
  const accept=offer.status==='incoming'
  const submit=()=>act(accept?'rematch_accept':'rematch',{id:r.id,stake:r.stake})
  if(!r.stake)return submit()
  modal('<small>'+mapName(r)+' · Private table</small><h3>Rematch with '+esc(offer.opponent)+'?</h3>'+
   '<p>'+amount(r.stake)+' each · Winner takes '+amount(r.stake*2)+'</p><p>'+
   (accept?'Accepting locks your entry and starts a new rack.':'Your entry locks only if they accept within two hours. You can cancel before then.')+
   '</p>'+button('ok',(accept?'Accept':'Send request')+' · '+amount(r.stake),'gold'),'Cancel')
  $('ok').onclick=submit
 }
}
function refreshRematch(){
 const panel=sheet.open&&sheet.querySelector('#rackRematch')
 if(!panel)return
 const html=rematchControls(room)
 if(panel.innerHTML!==html){panel.innerHTML=html;bindRematch(panel)}
}

function endCard(){
 unlock()
 modal('<small>The Rusty Lung · Rack complete</small><h3>'+esc(winnerLabel())+'</h3><p>'+esc(s.msg)+' · '+s.n+' shots</p>'+
 '<p id="payout" hidden></p>'+
 (mode==='online'?'<div id="rackRematch" aria-live="polite">'+rematchControls(room)+'</div>'+button('leave','See table',room.rematch?'':'gold'):button('again','Rematch','gold')+button('leave','Back to the Lung'))+(replay?button('replay','Watch final shot'):''),'View table')
 rewardLine()
 if(mode==='online')bindRematch(sheet)
 if($('again'))$('again').onclick=()=>{if(s.winner>=0)local(mode)}
 if($('replay'))$('replay').onclick=playBack
 $('leave').onclick=back
}
const options=Pool.maps.map((m,i)=>'<option value="'+i+'">'+m.title+' · '+['Classic','Wind','Slope'][i]+'</option>').join('')
const mapName=r=>Pool.maps[r.map||0].title
const date=v=>new Date(v).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})
function returnHome(){
 // Replace the table URL so Back cannot reopen the rack we just parked.
 location.replace(flight?'/flight/':'/?from=billiards')
}
function back(){
 if(busy)return
 if(page==='match'&&mode==='online'){showRoom(room);return}
 if(page==='lobby'){returnHome();return}
 lobby()
}
$('back').onclick=back
function lobby(){
 screen('lobby');room=null;mode=null;
 const savedPractice=readTable(practiceKey)
 $('resumePractice').hidden=!savedPractice
 if(savedPractice){
   $('resumePractice').textContent='Resume · '+(savedPractice.mode==='local'?'Pass & Play':bots[savedPractice.skill])+' · '+mapName(savedPractice.state)
   $('resumePractice').onclick=()=>resume(savedPractice)
 }
 seen=0;muted=false;list=null;history.replaceState(null,'',location.pathname)
 $('find').setAttribute('aria-expanded','false');$('yourRooms').hidden=true;$('browse').hidden=true;
 $('network').textContent=owner?'Checking tables…':''
 $('mine').innerHTML=$('open').innerHTML=''
 if(flight){
  $('network').textContent='Saved on this device · No Gold, XP or wagers'
 }else if(!owner){
  $('network').innerHTML='<a href="/">Sign in to WBW</a> for online tables. Practice here for free.'
  $('mine').innerHTML='<div class="empty">Play against a bot or share your phone.</div>'
  $('open').innerHTML='<div class="empty">Sign in to find other Generals.</div>'
 }else poll()
}
const rpc=async(action,params={})=>{
 if(!owner||uid()!==owner)throw Error('Sign in again')
 const result=await sb.rpc('wbw_pool',{action,params},AbortSignal.timeout(12000))
 if(uid()!==owner)throw Error('Account changed')
 return result
}
function listing(r){
 const request=r.rematch?.status
 const name=r.turn?.opponent||r.rematch?.opponent||r.host
 const row='<button class="item" data-room="'+r.id+'"><i>'+r.cap+'</i><div><b>'+esc(name)+' · '+mapName(r)+'</b><span class="sub">'+(r.state==='open'?r.count+'/'+r.cap+' seated':request==='incoming'?'Rematch request':request==='sent'?'Rematch sent':r.state==='won'?esc(r.champ)+' won':r.state==='void'?'Canceled':'Round '+r.round)+' · '+amount(r.stake)+'</span></div><small>'+(r.state==='live'?(r.turn?.mine?'Your shot':'View'):r.mine?'View':'Details')+' ›</small></button>'
 return r.mine?'<div class="tableRow">'+row+'<button data-log data-room="'+r.id+'" aria-label="Chat log · '+esc(name)+'">Chat log</button></div>':row
}
function showList(r){
 list=r
 $('yourRooms').hidden=!r.rooms.some(x=>x.mine)
 const n=r.rooms.filter(x=>!x.mine).length
 $('findState').textContent=n?n+' open '+(n===1?'table':'tables')+' · Join or host':'Browse open tables'
 $('network').textContent=amount(r.gold||0).replace('Free','0 Gold')+' available'+(r.eligible?'':' · Free tables only')
 for(const id of ['mine','open']){
  const rows=r.rooms.filter(v=>v.mine===(id==='mine')).sort((a,b)=>Number(b.rematch?.status==='incoming')-Number(a.rematch?.status==='incoming'))
  const recent=v=>v.state==='won'&&!['incoming','sent'].includes(v.rematch?.status)||v.state==='void'
  const historyRows=rows.filter(recent)
  const historyOpen=$(id).querySelector('details')?.open
  const historyList=historyRows.length?'<details'+(historyOpen?' open=""':'')+'><summary>Recent results ('+historyRows.length+')</summary>'+historyRows.map(listing).join('')+'</details>':''
  const nodes=(rows.filter(v=>!recent(v)).map(listing).join('')+historyList)||'<div class="empty">'+(id==='mine'?'No active games.':'No open tables right now. Create one and invite a General.')+'</div>'
  if($(id).innerHTML!==nodes)$(id).innerHTML=nodes
 }
}
function showRoom(r){
 if(room?.id!==r.id){seen=r.chat?.at(-1)?.i||0;unread=0;muted=false}
 screen('room');room=r;mode='online';history.replaceState(null,'','#'+r.id)
 renderRoom();showChat()
}
function renderRoom(){
 const r=room,k=r.rack,open=r.state==='open',active=r.state==='live',playing=active&&k&&k.result==null
 let h='<small>'+mapName(r)+' · '+(r.listed?'Open listing':'Invite only')+'</small><h1>'+(r.cap===2?'Head to head':r.cap+'-player tournament')+'</h1><p>'+Pool.maps[r.map].note+'</p>'
 h+='<div class="card"><div>Entry per player<br><strong>'+amount(r.stake)+'</strong></div><div>'+(r.stake?'Winner gets<br><strong>'+amount(r.stake*r.cap):'No Wager<br><strong>One rack')+'</strong></div></div>'
 if(open){
  h+=r.mine?button('share','Invite a General','gold'):button('join','Join · '+amount(r.stake),'gold')
  h+='<p>Starts when full. Expires '+date(r.expires)+'.</p><h2>Seats · '+r.count+'/'+r.cap+'</h2>'
  for(let i=0;i<r.cap;i++)h+='<div class="seat"><i>'+(i+1)+'</i><span>'+esc(r.names[i]||'Open seat')+'</span></div>'
  if(r.mine)h+=button('cancel','Cancel table'+(r.stake?' & refund everyone':''),'danger')
 }else if(playing){
  h+=button('play',(k.s.side===k.seat?'Your shot':'Watch table')+' · Round '+k.round,'gold')+'<p>Turn expires '+date(k.deadline)+'.</p>'
 }else if(active)h+='<p>'+(k?.seat===k?.result?'You advanced. Waiting for the other table.':'You’re out. Follow the bracket below.')+'</p>'
 else h+='<h3>'+(r.state==='won'?esc(r.champ)+' wins!':r.stake?'Canceled · Entries refunded':'Canceled')+'</h3>'
 h+=rematchControls(r)
 if(k?.result!=null&&k.prev&&k.q&&k.s.winner>=0)h+=button('lastShot','Watch final shot')
 if(r.mine)h+=button('roomchat','Chat log')
 let round=0
 if(r.bracket)for(const b of r.bracket){
  if(round!==b.r){round=b.r;h+='<h2>'+(2**round===r.cap?'Final':'Round '+round)+'</h2>'}
  h+='<div class="bracket"><div class="item"><div class="'+(b.w===0?'win':'')+'">'+esc(b.a)+'</div>vs<div class="'+(b.w===1?'win':'')+'">'+esc(b.b)+'</div></div><span class="sub">'+(b.w==null?'Playing':esc(b.w?b.b:b.a)+' won · '+esc(b.reason))+'</span></div>'
 }
 $('room').innerHTML=h+'<details><summary>Table rules</summary>'+(open||k?.s?.house===1?houseRules:'')+terms()+'</details>'
 bindRematch($('room'))
 if($('join'))$('join').onclick=()=>confirmSeat('join',r)
 if($('play'))$('play').onclick=()=>openRack(k)
 if($('lastShot'))$('lastShot').onclick=()=>openRack(k,null,true)
 if($('cancel'))$('cancel').onclick=()=>confirmAction('cancel')
 if($('roomchat')){$('roomchat').onclick=chat;paintUnread()}
 if($('share'))$('share').onclick=async()=>{
  try{
   if(navigator.share)await navigator.share({title:'Join a WBW table',text:mapName(r)+' · '+amount(r.stake)+' entry',url:link(r.id)})
   else{await navigator.clipboard.writeText(link(r.id));toast('Invite copied')}
  }catch(e){if(e.name!=='AbortError')modal('<h3>Invite link</h3><input type="text" readonly value="'+link(r.id)+'">')}
 }
}
// One per-device receipt per rack. Only advance after the shot finishes.
const seenKey=k=>saveKey+':viewed:'+k.id
function viewed(k){
 try{return Number(localStorage.getItem(seenKey(k))||0)}catch{return 0}
}
function noteViewed(k){
 if(!owner||owner!==uid()||!k)return
 try{if(k.s.n>viewed(k))localStorage.setItem(seenKey(k),String(k.s.n))}catch{}
}
function unseen(k,n=0){
 return k?.prev&&Array.isArray(k.q)&&k.prev.side!==k.seat&&k.prev.n+1===k.s.n&&k.s.n>Math.max(viewed(k),n)
}
async function openRack(k,a,force=false){
 const watch=force||unseen(k,a?.n)
 start(watch?k.prev:k.s)
 if(k.prev&&k.q)replay=[k.prev,k.q]
 if(watch){
  const tag=epoch
  try{await animate(k.prev,k.q,force)}catch{}
  if(epoch!==tag)return
  setShot(k.s)
 }else if(a)restoreAim(a)
 noteViewed(k)
 if(watch||k.s.hand)showFoul()
}
function rackArgs(q){return {id:room.id,rack:room.rack.id,n:room.rack.s.n,q}}
async function receive(r,own=false){
 if(!room||room.id!==r.id||r.rev<room.rev)return
 const old=room.rack,k=r.rack
 if(!missing&&!own&&room.rev===r.rev&&room.rematch?.status===r.rematch?.status)return
 room=r
 showChat()
 if(page==='room'){missing=false;renderRoom();return}
 refreshRematch()
 if(!k||old.id!==k.id){showRoom(r);return}
 const changed=s.n!==k.s.n
 if(missing&&!changed&&k.result==null){
  const unconfirmed=awaitingShot
  awaitingShot=false;missing=false;hud();draw()
  if(unconfirmed){replay=null;flash('Shot unconfirmed · Check the table',2800)}
  return
 }
 if(!own&&changed&&unseen(k,s.n)){
  if(k.prev.n!==s.n)setShot(k.prev)
  replay=[k.prev,k.q]
  const tag=epoch
  try{await animate(...replay)}catch{}
  if(epoch!==tag)return
 }
 if(changed||missing||(k.result!=null&&s.winner===-1)){
  noteViewed(k)
  awaitingShot=false
  setShot(k.result==null?k.s:{...k.s,winner:k.result,msg:k.reason})
  if(k.result==null)showFoul()
 }
}
let fetching=false,awaitingShot=false
async function poll(){
 if(!owner||busy||paused||fetching||document.hidden||page==='match'&&mode!=='online')return
 const token=++read
 fetching=true
 try{
  const res=room?await rpc('watch',{id:room.id}):await rpc('list')
  if(token===read){if(room)await receive(res);else showList(res)}
 }catch(e){
  if(token!==read)return
  if(page==='lobby')$('network').textContent='Online tables unavailable. Tap ↻ to retry. Practice still works.'
  else if(!room?.mine&&/Table unavailable|expired/i.test(e.message)){lobby();toast('This seat is no longer available')}
  else if(!missing){toast('Connection lost · Retrying');missing=true;if(page==='match'){hud();release()}}
 }finally{fetching=false}
}
async function loop(){await poll();setTimeout(loop,page==='lobby'?9000:page==='room'&&!(sheet.open&&$('talk'))?2700:1150)}
setTimeout(loop,1350);addEventListener('online',poll);document.addEventListener('visibilitychange',poll)
$('refresh').onclick=poll
for(const id of ['mine','open'])$(id).onclick=e=>{const t=e.target.closest('[data-room]');if(t)act('watch',{id:t.dataset.room,log:t.hasAttribute('data-log')})}
async function act(action,params){
 if(busy)return
 const token=epoch;busy=true;read++
 if($('ok')){$('ok').disabled=true;$('ok').textContent='Checking…'}
 try{
  const {rematchPlay,...args}=params
  let r=await rpc(action,args)
  const accepted=action==='rematch_accept'&&r.rematch?.status==='ready'
  if(accepted&&epoch===token)r=await rpc('watch',{id:r.rematch.id})
  if(epoch===token){
   const a=restoreId;restoreId=null;showRoom(r)
   if((accepted||rematchPlay)&&r.mine&&r.state==='live'&&r.rack?.result==null&&r.rack){await openRack(r.rack);return}
   if(action.startsWith('rematch')&&!accepted&&!r.rematch)toast(action==='rematch_stop'?'Rematch closed':'Rematch no longer available')
   if(params.log&&r.mine){chat();return}
   if(a&&a.id===r.id){
    const k=r.rack
    if(k&&r.mine&&k.id===a.rack&&((r.state==='live'&&k.result==null)||(k.s.winner>=0&&unseen(k,a.n)))){
     await openRack(k,a)
    }else clearTable()
   }else if((params.turn||launchTurn&&params.id===invite)&&action==='watch'&&r.mine&&r.state==='live'&&r.rack?.result==null&&r.rack?.seat===r.rack?.s?.side){
    $('play')?.click()
   }
  }
 }catch(e){
  if(token!==epoch)return
  const safe=/Not enough spendable Gold|Table changed|Table unavailable|Only verified human accounts may wager|Table expired|Table limit reached|Finish an existing match first|Rack changed/i.exec(e.message)
  if(restoreId){
   const active=restoreId;restoreId=null
   if(safe)clearTable()
   else{
    modal('<h3>Reconnect to your table</h3><p>Could not confirm the latest turn.</p>'+button('retryTable','Retry','gold'),'Back to lobby')
    $('retryTable').onclick=()=>{sheet.close();resume(active)}
    $('dismiss').onclick=()=>{clearTable();sheet.close()}
    return
   }
  }
  if(action.startsWith('rematch')){
   if($('ok')){$('ok').disabled=false;$('ok').textContent='Retry · '+amount(params.stake)}
   toast(safe?(safe[0]==='Not enough spendable Gold'?'Both players need enough Gold for the wager.':safe[0]):'Rematch unconfirmed. Check Your games or try again.')
   return
  }
  if(safe){sheet.close();toast(safe[0]);return}
  if($('ok')){$('ok').disabled=false;$('ok').textContent='Retry same request'}
  toast('Couldn’t confirm. Check Your games before creating another.')
 }finally{busy=false}
}
function create(cap){
 if(!owner||!list){modal('<h3>Online tables</h3><p>'+(owner?'Waiting for a connection.':'Sign in to WBW to join an online game.')+'</p>'+button('login',owner?'Refresh':'Sign in','gold'));$('login').onclick=()=>{sheet.close();if(owner)poll();else location.assign('/')};return}
 modal('<small>The Rusty Lung</small><h3>'+(cap===2?'Create a table':'Run a tournament')+'</h3>'+
 '<label>Venue<select id="venue">'+options+'</select></label>'+
 (cap===2?'':'<label>Players<select id="cap"><option>4</option><option>8</option></select></label>')+
 '<label>Seats<select id="access"><option value="open">Open to everyone</option><option value="link">Invite only</option></select></label>'+
 '<label>Entry per player<select id="stake"><option value="0">Free</option>'+(list.eligible?[25,50,100,250,500,1000].map(n=>'<option value="'+n+'" '+(list.gold<n?'disabled':'')+'>'+amount(n)+'</option>').join(''):'')+'</select></label><p id="preview"></p>'+button('review','Review table','gold'),'Cancel')
 const values=()=>({cap:+($('cap')?.value||cap),map:+$('venue').value,listed:$('access').value==='open',stake:+$('stake').value})
 function preview(){const r=values();$('preview').textContent=Pool.maps[r.map].note+' · '+(r.stake?'Winner takes '+amount(r.stake*r.cap):'No Wager')}
 sheet.querySelectorAll('select').forEach(el=>el.onchange=preview);preview()
 $('review').onclick=()=>confirmSeat('create',{...values(),id:crypto.randomUUID()})
}
$('new').onclick=()=>create(2);$('cup').onclick=()=>create(4)
$('find').onclick=()=>{
 if(!owner)return create(2)
 const section=$('browse')
 section.hidden=!section.hidden
 $('find').setAttribute('aria-expanded',String(!section.hidden))
 if(!section.hidden){poll();section.scrollIntoView({block:'nearest'})}
}
$('refreshOpen').onclick=poll
function confirmSeat(action,r){
 const {cap,map,stake,id,listed}=r
 modal('<small>'+mapName(r)+' · '+cap+' players</small><h3>'+(stake?'Lock '+amount(stake)+'?':'Free table')+'</h3><p>'+Pool.maps[map].note+' · '+(listed?'Public':'Invite only')+'</p><p>'+(stake?'Winner takes '+amount(stake*cap)+'. You risk '+amount(stake)+'.':'No Gold will change hands.')+'</p>'+terms()+button('ok',(action==='create'?'Create':'Join')+' · '+amount(stake),'gold'),'Cancel')
 $('ok').onclick=()=>act(action,{id,stake,cap,map,listed})
}
function confirmAction(action){
 const args=action==='cancel'?{id:room.id}:rackArgs()
 modal(action==='cancel'?'<h3>Cancel for everyone?</h3><p>All seated players get their entry back.</p>'+button('ok','Cancel table','danger'):'<h3>Resign this rack?</h3><p>Your opponent wins this pairing. Your entry won’t be refunded.</p>'+button('ok','Resign this rack','danger'),'Keep playing')
 $('ok').onclick=()=>act(action,args)
}
let unread=0
function paintUnread(){
 for(const [id,title] of [['chat','Chat'],['roomchat','Chat log']]){
  const el=$(id)
  if(!el)continue
  el.classList.toggle('unread',unread>0)
  el.textContent=title+(unread?' ('+Math.min(unread,99)+')':'')
 }
}
let earlier=[]
function showChat(){
 const msgs=room.chat||[],last=msgs.at(-1)
 const box=sheet.open&&$('talk')
 if(box){
  const follow=!box.dataset.ready||box.scrollHeight-box.clientHeight-box.scrollTop<32
  const top=box.scrollTop
  const log=[...earlier,...msgs.filter(m=>!earlier.length||m.i>earlier.at(-1).i)]
  box.innerHTML=muted?'<p>Chat muted.</p>':log.length?log.map(m=>'<p>'+(m.at?'<time>'+esc(new Date(m.at).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'}))+'</time>':'')+'<b class="'+(m.me?'own':'')+'">'+esc(m.by)+'</b> '+esc(m.text)+'</p>').join(''):'<p>Only the Generals at this table can read this.</p>'
  $('older').hidden=muted||!!$('older').dataset.end||!log.length||(!earlier.length&&!room.more)
  box.dataset.ready='1'
  box.scrollTop=follow?box.scrollHeight:top
  unread=0
 }else if(!muted){
  const incoming=msgs.filter(m=>m.i>seen&&!m.me)
  unread+=incoming.length
  const recent=incoming.at(-1)
  if(recent&&page==='match'&&!sheet.open&&!paused&&$('flash').hidden)
    flash(recent.by+' · '+recent.text.slice(0,54),2200)
 }
 if(last)seen=Math.max(seen,last.i)
 paintUnread()
}
function chat(){
 earlier=[]
 const closed=room.closed||room.state==='void'
 modal('<div class="split"><h3>Chat log</h3>'+button('mute',muted?'Unmute':'Mute')+'</div><p class="fine">'+(room.cap>2?'All tournament players':'Only this table')+' · Last 48 hours</p><button id="older" hidden>Earlier messages</button><div id="talk" role="log"><p>Only the Generals at this table can read this.</p></div><div class="pats">'+['Nice shot!','Pure luck.','Call the medic.','Buy me a round?','GG'].map(t=>button('',t)).join('')+'</div><form class="row" id="send"><input type="text" id="msg" maxlength="180" autocomplete="off" placeholder="Talk to the table" aria-label="Message"><button class="gold">Send</button></form>')
 if(closed){$('send').hidden=true;sheet.querySelector('.pats').hidden=true;$('send').insertAdjacentHTML('afterend','<p>Chat closed</p>')}
 const older=$('older'),box=$('talk')
 older.onclick=async()=>{
  if(older.disabled)return
  older.disabled=true
  try{
   const page=await rpc('history',{id:room.id,before:(earlier[0]||room.chat[0]).i})
   if(!older.isConnected||!sheet.open)return
   const height=box.scrollHeight,top=box.scrollTop
   earlier=[...(page.chat||[]),...earlier]
   showChat();older.hidden=!page.more;older.dataset.end=page.more?'':'1'
   box.scrollTop=top+(box.scrollHeight-height)
  }catch{toast('Could not load earlier messages. Try again.')}
  finally{older.disabled=false}
 }
 showChat()
 $('mute').onclick=()=>{muted=!muted;chat()}
 async function send(text){
  if(!text.trim()||chatBusy)return
  chatBusy=true;const id=room.id,el=$('msg')
  try{
   const r=await rpc('chat',{id,text})
   if(room?.id!==id)return
   if(el.value===text)el.value=''
   if(r.rev>=room.rev){room.chat=r.chat;room.more=r.more;showChat()}
  }catch{if(room?.id===id)toast('Message unconfirmed. Wait a moment and check chat.')}
  finally{chatBusy=false}
 }
 $('send').onsubmit=e=>{e.preventDefault();send($('msg').value)}
 sheet.querySelectorAll('.pats button').forEach(el=>el.onclick=()=>send(el.textContent))
}
$('chat').onclick=chat
const bgm=new Audio(),themeKey=flight?'wbw:flight:pool:cue':'pool-v1-'+(owner||'guest')
const bots=["Squire","Knight","Warlord"]
let skill=1
let music=true,level=1,cue=0,winRecorded=false,practiceMap=0
try{music=!flight&&localStorage.poolMusic!=='off';level=Math.min(6,Math.max(1,Number(localStorage[themeKey])||1));cue=Number(localStorage[themeKey+'-cue'])||0}catch{}
if(cue<0||cue>=level||!Number.isInteger(cue))cue=0
bgm.preload='none';bgm.loop=true;bgm.volume=.18
let mixer
function volume(v){
 try{
  if(!mixer&&Sfx.ctx){
   const ctx=Sfx.ctx,source=ctx.createMediaElementSource(bgm)
   mixer=ctx.createGain();source.connect(mixer).connect(ctx.destination);bgm.volume=1
  }
  if(mixer){mixer.gain.cancelScheduledValues(Sfx.ctx.currentTime);mixer.gain.setTargetAtTime(v,Sfx.ctx.currentTime,.06)}
  else bgm.volume=v
 }catch{}
}
let fading=false,musicTry=0
function stopMusic(){
 musicTry++;fading=false;bgm.pause()
}
function playMusic(){
 if(flight||!music||document.hidden||!bgm.paused||fading)return
 if(!bgm.src)bgm.src='billiards.mp3'
 const token=++musicTry
 fading=true
 volume(0)
 if(mixer)mixer.gain.value=0
 bgm.play().then(()=>{
  if(token!==musicTry)return
  fading=false
  if(mixer){
   const param=mixer.gain,t=Sfx.ctx.currentTime
   param.cancelScheduledValues(t);param.setValueAtTime(0,t);param.linearRampToValueAtTime(.18,t+1.1)
  }else{
   const start=performance.now()
   function ramp(t){
    if(token!==musicTry||bgm.paused||mixer)return
    const k=Math.max(0,Math.min(1,(t-start)/1100))
    bgm.volume=.18*k;if(k<1)requestAnimationFrame(ramp)
   }
   requestAnimationFrame(ramp)
  }
 }).catch(()=>{if(token===musicTry)fading=false})
}
addEventListener('pointerdown',playMusic,{passive:true})
document.addEventListener('visibilitychange',()=>document.hidden?stopMusic():playMusic())
addEventListener('pagehide',stopMusic)
try{
 const at=flight?0:Number(sessionStorage.getItem('wbw:pool:arrival'))
 if(!flight)sessionStorage.removeItem('wbw:pool:arrival')
 if(music&&Date.now()-at<30000){bgm.preload='auto';bgm.src='billiards.mp3';playMusic()}
}catch{}
function menu(){
 const online=mode==='online',active=page==='match'
 modal('<small>The Rusty Lung · Cue level '+level+'</small><h3>'+(active?mapName(s):'Your locker')+'</h3>'+
 (active?'<p>'+Pool.maps[s.map].note+(online?' · Turn ends '+date(room.rack.deadline):'')+'</p>':'')+
 (active&&s.winner>=0&&!paused?(online?'<div id="rackRematch" aria-live="polite">'+rematchControls(room)+'</div>':button('again','Rematch','gold')):'')+
 (active&&replay&&!paused?button('reviewShot','Replay last shot'):'')+button('book','How to play')+
 '<div class="split">'+button('music','Music '+(music?'on':'off'))+button('effects','Effects '+(Sfx.on?'on':'off'))+'</div>'+
 '<h2>Choose your cue</h2><div id="cues">'+Art.colors.map((c,i)=>'<button aria-label="'+['Maple','Jade','Burgundy','Cobalt','Amethyst','Imperial'][i]+'" data-color="'+i+'" '+(i>=level?'disabled':'')+'><span style="background:'+c+'"></span>'+(i>=level?'Lv '+(i+1):cue===i?'✓':'')+'</button>').join('')+'</div><p class="fine">Each win against '+(flight?'a bot':'a bot or an online opponent')+' unlocks a new finish on this device. Every cue plays the same.</p>'+
 (active?button('leave',online?'Return to table room':'Leave practice')+(online&&room.rack.result==null&&!paused?button('resign','Resign this rack','danger'):''):''))
 if(active&&online)bindRematch(sheet)
 if($('again'))$('again').onclick=()=>{if(s.winner>=0)local(mode)}
 $('music').hidden=flight
 $('music').onclick=()=>{music=!music;try{localStorage.poolMusic=music?'on':'off'}catch{}if(music)playMusic();else stopMusic();menu()}
 $('effects').onclick=()=>{Sfx.toggle();menu()}
 $('book').onclick=rules
 $('cues').querySelectorAll('button').forEach(b=>b.onclick=()=>{cue=+b.dataset.color;try{localStorage[themeKey+'-cue']=cue}catch{}if(active)Art.setup(s.map,cue,radius());draw();menu()})
 if($('reviewShot'))$('reviewShot').onclick=playBack
 if($('leave'))$('leave').onclick=online?back:leavePractice
 if($('resign'))$('resign').onclick=()=>confirmAction('resign')
}
function leavePractice(){
 if(s.winner>=0)return back()
 modal('<h3>Leave this rack?</h3>'+button('saveRack','Save & exit','gold')+button('quit','Discard rack','danger'),'Keep playing')
 $('saveRack').onclick=()=>{
  parked=true
  if(!remember()){parked=false;toast('Could not save this rack. Keep playing or free up storage.');return}
  returnHome()
 }
 $('quit').onclick=back
}
$('details').onclick=menu;$('exitTable').onclick=()=>mode==='online'?back():leavePractice()
$('locker').onclick=menu
function unlock(){
 if(winRecorded||mode==='local'||seat()!==s.winner||level>=6)return
 winRecorded=true
 try{
  const k=themeKey+'-won'
  let ids=JSON.parse(localStorage[k]||'[]')
  if(mode==='online'){
   if(ids.includes(room.rack.id))return
   localStorage[k]=JSON.stringify([...ids,room.rack.id].slice(-10))
  }
  localStorage[themeKey]=++level
 }catch{}
}
function rankButtons(){
 const badges=['M7 9L20 14L33 9L31 23L20 31L9 23ZM11 16L20 21L29 16','M9 31H31L28 23L29 13L21 6L21 11L10 18L13 22L20 20L14 27ZM23 15H24','M5 12L13 18L20 7L27 18L35 12L31 27H9ZM10 31H30']
 return '<div id="rivals">'+bots.map((name,i)=>'<button id="ai'+i+'" aria-pressed="'+(i===skill)+'"><svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40"><path d="'+badges[i]+'" stroke="#f6d697" fill="#c2924e33" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg><b>'+name+'</b><span>'+(owner?rewards.map(rewardText):['Easy','Medium','Hard'])[i]+'</span></button>').join('')+'</div>'
}
function showRanks(){
 $('rankChoice').innerHTML=rankButtons()
 bots.forEach((name,i)=>$('ai'+i).onclick=()=>{skill=i;showRanks()})
}
showRanks()
function practice(m){
 const saved=readTable(practiceKey)
 if(saved&&saved.mode!=='online'){
  modal('<h3>Continue your saved rack?</h3>'+button('continueRack','Resume practice','gold')+button('replaceRack','Choose a new table'),'Cancel')
  $('continueRack').onclick=()=>resume(saved)
  $('replaceRack').onclick=()=>pickTable(m,true)
  return
 }
 pickTable(m)
}
function pickTable(m,replace=false){
 const ai=m==='bot'
 const pick=ai?'<p>'+bots[skill]+' · '+['Easy','Medium','Hard'][skill]+'</p>':'<p>Two players take turns on this device.</p>'
 modal('<small>No Wager</small><h3>'+(ai?'Play vs Bots':'Pass & Play')+'</h3>'+pick+(ai&&owner?'<p class="fine">Sink the 8 legally to earn '+rewardText(rewards[skill])+'. XP has no daily cap. Gold on the first five eligible Arcade wins daily.</p>':'')+(replace?'<p>Choosing a table replaces your saved practice rack.</p>':'')+'<h2>Choose a table</h2>'+Pool.maps.map((v,i)=>button('practice'+i,'<span class="preview scene'+i+'"></span><span>'+v.title+'<span class="sub">'+v.note+'</span></span><i>›</i>','map-choice')).join(''),'Back')
 Pool.maps.forEach((v,i)=>$('practice'+i).onclick=()=>{practiceMap=i;local(m)})
}
$('bot').onclick=()=>practice('bot');$('local').onclick=()=>practice('local')
// Keep one active table per account. Only the server restores an online rack.
const saveKey=flight?'wbw:flight:pool:active:1':'wbw:pool:active:1:'+(owner||'guest')
const practiceKey=saveKey+':practice'
let parked=false
let pendingShot=null,restoreId=null
addEventListener('keydown',ev=>{
 if(page==='match'&&Pool.mustCall(s)&&!sheet.open&&/^[1-6]$/.test(ev.key))callPocket(+ev.key-1)
})
function clearTable(){
 try{
  if(!flight&&(mode==='local'||mode==='bot'))localStorage.removeItem(practiceKey)
  localStorage.removeItem(saveKey)
 }catch{}
}
function remember(){
 if(page!=='match'||!s||uid()!==owner)return
 if(s.winner>=0)return clearTable()
 const active={lineRule:true,at:Date.now(),mode,called,angle,spin,placing:place,point:balls[0],n:s.n,parked}
 if(mode==='online'){active.id=room.id;active.rack=room.rack.id}
 else Object.assign(active,{skill,state:s,shot:pendingShot,receipt,recorded})
 try{
  const data=JSON.stringify(active)
  if(!flight&&mode!=='online')localStorage.setItem(practiceKey,data)
  localStorage.setItem(saveKey,data)
  return true
 }catch{return false}
}
function readTable(key=saveKey){
 try{
  const a=JSON.parse(localStorage.getItem(key))
  if(!a||!['online','bot','local'].includes(a.mode))return
  if(a.mode==='online')return !flight&&key===saveKey&&a.at>Date.now()-86400000?a:undefined
  if(a.state?.house===1&&a.state.balls?.length===16&&Pool.maps[a.state.map]&&bots[a.skill])return a
 }catch{}
}
function restoreAim(a){
 if(a.n!==s.n||!mine()||!Number.isFinite(a.angle))return
 if(s.hand&&(!Array.isArray(a.point)||a.point.length!==2||!a.point.every(Number.isInteger)||!Pool.canPlace(s,...a.point)))return
 if(s.hand){balls[0]=a.point;place=a.placing!==false}
 if(Pool.mustCall(s)&&Number.isInteger(a.called)&&a.called>=0&&a.called<6)called=a.called
 angle=a.angle
 if(a.spin?.length===3&&a.spin.every(Number.isInteger)&&Math.hypot(a.spin[0],a.spin[1])<=100&&a.spin[2]>=0&&a.spin[2]<=100)spin=a.spin
 hud();draw();remember()
}
function resume(a){
 if(a.mode==='online'){
  restoreId=a
  act('watch',{id:a.id})
  return
 }
 try{
  const interrupted=a.shot&&a.mode==='bot'&&a.state?.side===1
  if(interrupted&&a.state.hand&&!a.lineRule)a.shot=null
  const state=a.shot&&!interrupted?Pool.resolve(a.state,a.shot,!a.lineRule):a.state
  if(state?.house!==1||state.balls?.length!==16||!Pool.maps[state.map]||!bots[a.skill])throw Error()
  receipt=a.receipt||null;recorded=a.recorded||[]
  if(a.shot&&!interrupted&&a.mode==='bot'&&!flight)recorded.push(a.shot)
  mode=a.mode;skill=a.skill;practiceMap=state.map;start(state);restoreAim(a);wakeBot()
  if(interrupted&&a.shot){
   waitingShot=a.shot;pendingShot=a.shot;remember()
  }else if(a.shot)replay=[a.state,a.shot]
  if(state.hand)showFoul()
 }catch{clearTable();lobby()}
}
addEventListener('pagehide',remember)
document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()})

const invite=flight?'':location.hash.slice(1),saved=readTable()
navigator.serviceWorker?.addEventListener('message',event=>{
 const data=event.data
 if(data?.type!=='wbw-pool-turn'||data.id!==room?.id||busy||paused)return
 if(page==='room'&&!sheet.open)act('watch',{id:data.id,turn:true})
 else poll()
})
const launchTurn=new URLSearchParams(location.search).get('play')==='1'
if(launchTurn)history.replaceState(null,'',location.pathname+location.hash)

lobby()
if(saved&&(!invite||saved.id===invite))resume(saved)
else if(/^[0-9a-f-]{36}$/.test(invite)){
 history.replaceState(null,'','#'+invite)
 if(owner)act('watch',{id:invite})
 else modal('<h3>Table invitation</h3><p>Sign in to WBW, then reopen your invite link to see the table.</p>'+button('signin','Sign in','gold'))
 if($('signin'))$('signin').onclick=()=>location.assign('/')
}
})()
