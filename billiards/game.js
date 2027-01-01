'use strict'
;(()=>{
const $=id=>document.getElementById(id),sheet=$('sheet'),sb=window.WBW_SB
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
function screen(next){
 stroke=null;locked=false
 epoch++;read++;page=next;clearTimeout(botTimer);paused=false;busy=false;missing=false
 $('clip').hidden=true;sheet.close();$('notice').hidden=true;$('flash').hidden=true
 for(const id of ['match','room','lobby'])$(id).hidden=id!==next
 document.body.classList.toggle('playing',next==='match')
 scrollTo(0,0)
}
function rules(){
 const roster=Art.sprites.slice(1).map((a,i)=>'<div><img src="'+a.toDataURL()+'" alt="">'+(i+1)+' · '+name(i+1)+'</div>').join('')
 modal('<small>The Rusty Lung · House rules</small><h3>Sink your seven. Then the 8.</h3>'+
 '<p><b>1. Break.</b> Tap a target or turn the stick. Pull the stick or the bar below the table, then release. Pull farther to hit harder. Slide back to zero to cancel.</p>'+
 '<p>On the break, sink an object ball or send at least four different object balls to the rails. The white ball never counts toward four. An 8 on the break is re-spotted.</p>'+
 '<p><b>2. Pick a side.</b> After the break, the first ball legally sunk assigns solids (1–7) or stripes (9–15). While open, hit either group first. Sink one of yours to keep shooting.</p>'+
 '<p><b>3. Avoid fouls.</b> Hit a legal ball first. Then pocket a ball or send any ball to a rail. A rail before contact or a brass bumper does not count. A miss, a wrong first hit or sinking the white ball (a scratch) is a foul.</p>'+
 '<p>House rule for fouls and illegal breaks — your opponent gets ball in hand. Tap Move cue, then tap a clear spot. Aim in any direction, including backwards.</p>'+
 '<p><b>4. Finish.</b> Clear your group, then sink the 8 on a separate, legal shot in any pocket. Sink it early or foul while pocketing it and you lose.</p>'+
 '<details><summary>Shot guide, spin & jumps</summary><p>Tap a ball to aim at its center. Fine-tune with + or −. The ring marks first contact. Gold shows the target’s path and white shows the cue ball’s deflection. Small gold arcs mark your remaining balls. Red warns of a wrong first hit. The guide estimates direction, not distance.</p><p>High contact follows the target. Low draws back. Left or right changes rail rebounds. A jump needs power. The mint dot estimates landing on clear felt. Clipping a ball on the way up still counts.</p></details>'+
 '<details><summary>Online, Gold & time limits</summary>'+terms()+'</details><details><summary>Meet the balls</summary><div id="roster">'+roster+'</div></details>','Got it')
}
$('help').onclick=$('rules').onclick=$('how').onclick=rules
function terms(){
 return '<p>One rack per pairing. Random seats and break order. Lose once and you’re out. In paid games, each entry locks immediately. The champion gets the entire pot.</p><p>Anyone seated can cancel before the start. Unfilled tables expire in 2 hours. Both refund everyone. Once play starts, resigning or missing a 24-hour turn loses the rack. An untouched two-player table expires with a refund. Tournament timeouts advance the opponent.</p>'
}
function local(k){mode=k;room=null;start(Pool.rack(practiceMap))}
function start(state){
 screen('match');winRecorded=false;replay=null
 people=mode==='online'?[room.rack.a,room.rack.b]:mode==='bot'?['You',bots[skill]+' · Bot']:['Player 1','Player 2']
 $('chat').hidden=mode!=='online'
 setShot(state)
}
const seat=()=>mode==='online'?room.rack.seat:mode==='bot'?0:s.side
const mine=()=>s.winner<0&&seat()===s.side
const can=()=>page==='match'&&!paused&&!missing&&mine()
function setShot(next){
 stroke=null;locked=false;s=next;Art.setup(s.map,cue,radius());paused=false;missing=false;place=false;spin=[0,0,0];power=s.n?56:90
 balls=s.balls.slice()
 if(s.hand){
  let [x,y]=balls[0].map(Math.round)
  if(!Pool.legal(balls,x,y,Pool.maps[s.map],radius())){
   let best=Infinity
   for(let a=radius();a<=360-radius();a+=4)for(let b=radius();b<=720-radius();b+=4){
    const d=(x-a)**2+(y-b)**2
    if(d<best&&Pool.legal(balls,a,b,Pool.maps[s.map],radius())){best=d;balls[0]=[a,b]}
   }
  }else balls[0]=[x,y]
 }
 const [x,y]=balls[0],g=Pool.target(s)
 const dist=p=>Math.hypot(p[0]-x,p[1]-y)
 const p=balls.filter((p,i)=>p&&i&&(g<0?i!==8:Pool.group(i)===g)).sort((a,b)=>dist(a)-dist(b))[0]
 angle=p?Math.atan2(p[1]-y,p[0]-x):-Math.PI/2
 hud();draw()
 if(s.winner>=0){endCard();return}
 if(!mine()&&mode==='bot')queueBot()
}
function showFoul(){
 if(!s.hand||s.winner>=0)return
 const reason=s.msg==='Illegal break'?'Illegal break · Sink one or rail four':s.msg==='Scratch'?'Scratch · Cue ball pocketed':'Foul · '+s.msg
 const who=mode==='local'?people[s.side]:mine()?'You':'Opponent'
 flash(reason+'\n'+who+' · Ball in hand',3000)
 $('flash').classList.add('foul')
}
function queueBot(){
 clearTimeout(botTimer)
 botTimer=setTimeout(bot,s.hand?2450:1100)
}
function bot(){
 if(page!=='match'||mode!=='bot'||paused||mine())return
 if(sheet.open||document.hidden){botTimer=setTimeout(bot,400);return}
 shoot(Pool.bot(s,skill))
}
function hud(){
 const g=Pool.target(s),ready=can()
 $('info').classList.remove('warning')
 for(let i=0;i<2;i++){
  const node=$('p'+i),group=s.solid<0?-1:+(s.solid!==i)
  const left=s.balls.filter((b,k)=>b&&k&&Pool.group(k)===group).length
  node.innerHTML=esc(people[i])+(mode==='online'&&i===seat()?' · You':'')+'<span>'+(group<0?'Open table':left?(group?'Stripes':'Solids')+' · '+left+' left':'On the 8')+'</span>'
  node.classList.toggle('active',s.side===i)
  if(s.hand&&s.side===i&&s.winner<0)node.querySelector('span').textContent='Ball in hand'
 }
 const goal=g===2?'Sink the 8':g<0?'Hit either group':g?'Hit stripes first':'Hit solids first'
 let hint=!s.n?'Aim · Pull back · Release':place?'Tap clear felt to place the white ball':goal
 if(mode==='local'&&s.n)hint=people[s.side]+' · '+hint
 if(s.map&&s.n&&mine()&&!place&&!s.hand)hint=(s.map===1?'Wind →':'Slope ↙')+' · '+(s.n?goal:'Break')
 if(!mine())hint=people[s.side]+(mode==='bot'?' is lining up a shot…':' to shoot')
 if(s.hand&&!place&&s.winner<0){
  const reason=s.msg==='Missed all balls'?'Miss':s.msg==='No rail after contact'?'No rail':s.msg==='Wrong ball first'?'Wrong ball':s.msg
  hint=reason+' · '+(mode==='local'?'P'+(s.side+1):mine()?'Your':'Their')+' ball in hand'
 }
 if(s.winner>=0)hint=people[s.winner]+' wins'
 $('info').dataset.hint=missing?'Reconnecting · Checking last shot…':paused?'Balls in motion…':hint
 for(const id of ['minus','plus','stroke','spin'])$(id).disabled=!ready
 $('stroke').disabled=!ready||place;meter()
 $('how').hidden=mode==='online'&&s.hand&&ready
 $('hand').hidden=!s.hand||!ready;$('hand').textContent=place?'Aim':'Move cue'
 $('spin').textContent=spin[2]?'Jump':spin[0]||spin[1]?'◉ Spin':'◉ Spin & jump'
 $('spin').classList.toggle('tuned',spin.some(Boolean))

}
const guide=(wind=0)=>({angle,opening:!s.n,teach:!s.n&&!stroke&&!locked,locked,turning:stroke?.kind==="turn",power:stroke?.travel||power,place,target:Pool.target(s),jump:spin[2],tip:spin,wind,drawback:stroke?.travel||0})
function draw(){
 if(page!=='match'||paused)return
 meter()
 const contact=Art.draw(balls,can()?guide():null)
 const info=$('info')
 const wrong=contact&&!contact.ok
 info.classList.toggle('warning',!!wrong)
 if(stroke?.travel&&!s.n&&stroke.travel<55&&!wrong)info.textContent='Break · Sink one or rail four'
 if(contact?.short&&stroke?.travel&&s.n&&!wrong)info.textContent='Too soft to reach · Pull farther'
 if(wrong){
  const g=Pool.target(s)
  const need=g<0?'a solid or stripe':g===2?'the 8':g?'stripes':'solids'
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
 $('coach').textContent=!ready?'':stroke?.kind==='keys'?'Enter to shoot':travel?'Lift to shoot':edge?'← Pull here':'← Pull & release'
 const info=$('info')
 info.textContent=!ready?info.dataset.hint:travel?(stroke.kind==='keys'?'Esc to cancel':stroke.table?'Sweep to re-aim · Zero cancels':'Return to zero to cancel'):stroke?.kind==='turn'?(stroke.cue?'Aiming · Pull back to shoot':'Aiming · Lift to keep this line'):locked?'Pull anywhere · Sweep to re-aim':info.dataset.hint
}
function release(){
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
  if(a.kind==='turn'&&a.finishTurn)a.finishTurn(ev)
  if(a.kind==='pull'){
   // The last sample can cancel power or finish a turn, never start a shot.
   if(a.travel&&a.stillPulled(ev))return commitPull(a)
   return release()
  }
  if(kind==='turn'&&a.tapLine!=null&&!a.moved&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<5){
   locked=false
   angle=a.tapLine
  }
  if(kind==='place'&&a.valid)place=false
  if(kind==='place'&&!a.valid)flash('Choose a clear spot')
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
$('hand').onclick=()=>{if(can()&&!stroke){$('flash').hidden=true;locked=false;place=!place;hud();draw()}}
function nudge(d){if(can()&&!stroke&&!place){angle+=d*.0028;draw()}}
for(const [id,d] of [['minus',-1],['plus',1]]){
 let hold
 $(id).onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);hold=setTimeout(()=>hold=setInterval(()=>nudge(d),42),340)}
 $(id).onlostpointercapture=()=>clearTimeout(hold)
 $(id).onclick=()=>nudge(d)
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
   a.valid=Pool.legal(balls,x,y,Pool.maps[s.map],radius())
   if(a.valid){balls[0]=[x,y];draw()}
   return
  }
  if(ev===e){draw();return}
  const [back,side]=project(x,y)
  if(Math.hypot(back,side)<(a.moved ? .5 : a.cue ? 1.5 : 3)&&a.kind!=='pull')return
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
 if(!place)a.finishTurn=ev=>point(ev,true)
 el.onpointermove=point;point(e)
}
$('table').onpointerdown=grabTable
// Include the strip beside the rails on tall and narrow displays.
$('felt').onpointerdown=e=>{
 if(e.target===e.currentTarget&&!place)grabTable(e)
}
$('spin').onclick=()=>{
 if(!can())return
 let [x,y,h]=spin
 modal('<small>Strike point</small><h3 id="readout"></h3><p>Drag the dot. High follows, low draws back. Left or right changes the rail bounce.</p><div id="contact" aria-label="Cue ball strike point"><span id="tip"></span></div><label>Jump <output id="height"></output><input type="range" id="lift" min="0" max="100" value="'+h+'"></label><p id="jumpTip"></p>'+button('apply','Set shot','gold')+button('zero','Center & reset'),'Cancel')
 function show(){
  $('tip').style.left=50+x*.42+'%';$('tip').style.top=50-y*.42+'%'
  $('readout').textContent=[y>5?'Follow':y< -5?'Draw':'',x>5?'Right':x< -5?'Left':''].filter(Boolean).join(' · ')||'Center'
  $('height').textContent=h?h+'%':'Off'
  $('jumpTip').textContent=!h?(y< -5?'A firm, low hit keeps backspin longer.':y>5?'The cue ball rolls forward after contact.':Math.abs(x)>5?'Watch the angle off the cushion.':'Center is a good place to start.'):Pool.jumpTicks(power*10,h)<(radius()===16?45:39)?'Too low to clear a full ball. Increase power or jump.':'Mint dot marks landing. Leave room to take off and land.'
 }
 const el=$('contact')
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);el.onpointermove(e)}
 el.onpointermove=e=>{
  if(!el.hasPointerCapture(e.pointerId))return
  const r=el.getBoundingClientRect(),a=e.clientX-r.x-r.width/2,b=r.y+r.height/2-e.clientY,k=Math.max(1,Math.hypot(a,b)/70)
  x=Math.round(a*1.41/k);y=Math.round(b*1.41/k)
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
 shoot([Math.round(Math.atan2(Math.sin(line),Math.cos(line))*1e5),power*10,...balls[0].map(Math.round),...spin],strength)
}
function animate(before,q,review=false,travel){
 const token=epoch,sim=Pool.fire(before,q),start=performance.now(),falls=[],sunk=[]
 const rolls=[],previous=sim.a.map(p=>p&&p.slice())
 const computer=!review&&mode==='bot'&&before.side===1
 const windup=travel!=null?55+travel*.28:computer?390:240
 let ticks=0,hit=false,film=[],endTick=0,focus=null
 paused=true;hud()
 const aim={opening:!before.n,angle:q[0]/1e5,power:q[1]/10,wind:0,jump:q[6]||0,tip:q.slice(4),target:Pool.target(before)}
 return new Promise(resolve=>{
  function frame(now){
   if(epoch!==token){volume(.18);return resolve(null)}
   const elapsed=now-start-windup
   if(elapsed<0){
    const t=Math.max(0,1+elapsed/windup)
    // Show the bot drawing the cue before the shorter forward stroke.
    aim.wind=computer?Math.max(0,(t-.68)/.32)**2:t**3
    aim.drawback=computer?aim.power*Math.min(1,t/.58):travel??aim.power
    Art.draw(sim.a,aim);requestAnimationFrame(frame);return
   }
   if(!hit){hit=true;volume(.064);Sfx.hit(4,q[1]/145,sim.a[0][0])}
   let done=false,step=0
   while(ticks<elapsed*.30&&step<20&&!done){
    done=sim.step();ticks++;step++
    for(const [i,k,v,x,y] of sim.events){
     Sfx.hit(k,v,x,step/300)
     if(k===1){
      if(i){
       sunk.push(name(i))
       if(!review){focus=[x,y];endTick=ticks}
      }
      const [u,w]=Pool.holes.find(([u,w])=>Math.hypot(x-u,y-w)<radius()+10)||[x,y]
      falls.push({i,x,y,u,w,at:now})
      if(!review)flash(!i?'Scratch!':sunk.length>1?sunk.length+' down!':name(i)+' down!')
     }
    }
    if(!review&&ticks%3===0&&(!focus||ticks<endTick+18)){
     film.push({t:ticks,a:sim.a.map(p=>p&&p.slice()),z:sim.z})
     if(film.length>49)film.shift()
    }
    sim.events.length=0
   }
   const drop=falls.map(a=>{const t=Math.min(1,(now-a.at)/155);return [a.i,a.x+(a.u-a.x)*t,a.y+(a.w-a.y)*t,t]}).filter(a=>a[3]<1)
   sim.a.forEach((p,i)=>{
    if(!p||!previous[i])return
    let dx=p[0]-previous[i][0],dy=p[1]-previous[i][1],length=Math.hypot(dx,dy)
    if(length>.12)rolls[i]=[Math.atan2(dy,dx)+($('table').width>1500?Math.PI/2:0),(rolls[i]?.[1]||0)+length/radius()]
    else if(step)rolls[i]=null
    previous[i]=p.slice()
   })
   Art.draw(sim.a,null,sim.z,drop,rolls)
   if(done&&!drop.length){
    volume(.18)
    const result=sim.finish()
    const title=result.winner===before.side?'Lights out!':sunk.length>=2?'Double trouble':sunk.length&&q[6]>70?'Air superiority':sunk.length&&Math.abs(q[5])>75?'English lesson':''
    if(focus&&!review&&!result.hand&&title&&result.winner!==1-before.side&&!sheet.open&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     const clip=$('clip')
     $('cliptitle').textContent=title
     $('cliptext').textContent=sunk.join('  ◆  ')
     clip.hidden=false
     let ended=false
     const footage=$('footage'),ctx=footage.getContext('2d'),when=performance.now()
     const horiz=$('table').width>1500
     const xx=horiz?focus[1]+24:focus[0]+24,yy=horiz?384-focus[0]:focus[1]+24
     const cx=Math.max(108,Math.min(horiz?660:300,xx)),cy=Math.max(89,Math.min(horiz?319:679,yy))
     let dropHit=false
     function end(){
      if(ended)return
      ended=true
      if(token===epoch){clip.hidden=true;Art.draw(result.balls,null)}
      resolve(result)
     }
     function take(now){
      if(ended)return
      if(token!==epoch||now-when>1850||sheet.open||horiz!==($('table').width>1500))return end()
      const t=Math.max(0,(now-when)/1540),f=film[Math.min(film.length-1,Math.floor(t*film.length))]
      if(f){
       Art.draw(f.a,null,f.z)
       const scale=1-.18*Math.min(t,1)
       ctx.fillStyle='#07131d';ctx.fillRect(0,0,648,534)
       ctx.drawImage($('table'),3*(cx-108*scale),3*(cy-89*scale),648*scale,534*scale,0,0,648,534)
       if(f.t>=endTick&&!dropHit){Sfx.hit(1,3,focus[0]);dropHit=true}
      }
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
 const tag=epoch,before=s,online=mode==='online'
 read++;replay=[s,q]
 const result=online?rpc('shoot',rackArgs(q)).catch(()=>null):null
 const next=await animate(s,q,false,travel)
 if(epoch!==tag||!next)return
 if(online){
  $('info').classList.remove('warning');$('info').textContent='Confirming shot…'
  const r=await result
  if(epoch!==tag)return
  paused=false
  if(!r){missing=true;hud();poll();return}
  receive(r,true)
 }else{setShot(next);showFoul()}
}
function playBack(){
 if(!replay||paused)return
 sheet.close();clearTimeout(botTimer);const tag=epoch;read++
 animate(...replay,true).then(()=>{if(tag!==epoch)return;paused=false;hud();draw();if(s.winner>=0)endCard();else if(mode==='bot'&&!mine())queueBot()})
}
function endCard(){
 unlock()
 modal('<small>The Rusty Lung · Rack complete</small><h3>'+esc(people[s.winner])+' wins</h3><p>'+esc(s.msg)+' · '+s.n+' shots</p>'+
 (mode==='online'?button('leave','See table','gold'):button('again','Rack ’em up','gold')+button('leave','Back to the Lung'))+(replay?button('replay','Watch final shot'):''),'View table')
 if($('again'))$('again').onclick=()=>local(mode)
 if($('replay'))$('replay').onclick=playBack
 $('leave').onclick=back
}
const options=Pool.maps.map((m,i)=>'<option value="'+i+'">'+m.title+' · '+['Classic','Wind','Slope'][i]+'</option>').join('')
const mapName=r=>Pool.maps[r.map||0].title
const date=v=>new Date(v).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})
function back(){
 if(busy)return
 if(page==='match'&&mode==='online'){showRoom(room);return}
 if(page==='lobby'){location.assign('/');return}
 lobby()
}
$('back').onclick=back
function lobby(){
 screen('lobby');room=null;mode=null;seen=0;muted=false;list=null;history.replaceState(null,'',location.pathname)
 $('find').setAttribute('aria-expanded','false');$('yourRooms').hidden=true;$('browse').hidden=true;
 $('network').textContent=owner?'Checking tables…':''
 $('mine').innerHTML=$('open').innerHTML=''
 if(!owner){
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
 return '<button class="item" data-room="'+r.id+'"><i>'+r.cap+'</i><div><b>'+esc(r.host)+' · '+mapName(r)+'</b><span class="sub">'+(r.state==='open'?r.count+'/'+r.cap+' seated':r.state==='won'?esc(r.champ)+' won':r.state==='void'?'Canceled':'Round '+r.round)+' · '+amount(r.stake)+'</span></div><small>'+(r.state==='live'?'Resume':r.mine?'View':'Details')+' ›</small></button>'
}
function showList(r){
 list=r
 $('yourRooms').hidden=!r.rooms.some(x=>x.mine)
 const n=r.rooms.filter(x=>!x.mine).length
 $('findState').textContent=n?n+' open '+(n===1?'table':'tables')+' · Join or host':'Join or host a table'
 $('network').textContent=amount(r.gold||0).replace('Free','0 Gold')+' available'+(r.eligible?'':' · Free tables only')
 for(const id of ['mine','open']){
  const rows=r.rooms.filter(v=>v.mine===(id==='mine'))
  const recent=v=>v.state==='won'||v.state==='void'
  const historyRows=rows.filter(recent)
  const historyOpen=$(id).querySelector('details')?.open
  const historyList=historyRows.length?'<details'+(historyOpen?' open=""':'')+'><summary>Recent results ('+historyRows.length+')</summary>'+historyRows.map(listing).join('')+'</details>':''
  const nodes=(rows.filter(v=>!recent(v)).map(listing).join('')+historyList)||'<div class="empty">'+(id==='mine'?'No active games.':'No open tables right now. Create one and invite a General.')+'</div>'
  if($(id).innerHTML!==nodes)$(id).innerHTML=nodes
 }
}
function showRoom(r){
 screen('room');room=r;mode='online';history.replaceState(null,'','#'+r.id)
 seen=0;renderRoom();showChat()
}
function renderRoom(){
 const r=room,k=r.rack,open=r.state==='open',active=r.state==='live',playing=active&&k&&k.result==null
 let h='<small>'+mapName(r)+' · '+(r.listed?'Open listing':'Invite only')+'</small><h1>'+(r.cap===2?'Head to head':r.cap+'-player tournament')+'</h1><p>'+Pool.maps[r.map].note+'</p>'
 h+='<div class="card"><div>Entry per player<br><strong>'+amount(r.stake)+'</strong></div><div>'+(r.stake?'Winner gets<br><strong>'+amount(r.stake*r.cap):'Bragging rights<br><strong>One rack')+'</strong></div></div>'
 if(open){
  h+=r.mine?button('share','Invite a General','gold'):button('join','Join · '+amount(r.stake),'gold')
  h+='<p>Starts when full. Expires '+date(r.expires)+'.</p><h2>Seats · '+r.count+'/'+r.cap+'</h2>'
  for(let i=0;i<r.cap;i++)h+='<div class="seat"><i>'+(i+1)+'</i><span>'+esc(r.names[i]||'Open seat')+'</span></div>'
  if(r.mine)h+=button('cancel','Cancel table'+(r.stake?' & refund everyone':''),'danger')
 }else if(playing){
  h+=button('play',(k.s.side===k.seat?'Your shot':'Watch table')+' · Round '+k.round,'gold')+'<p>Turn expires '+date(k.deadline)+'.</p>'
 }else if(active)h+='<p>'+(k?.seat===k?.result?'You advanced. Waiting for the other table.':'You’re out. Follow the bracket below.')+'</p>'
 else h+='<h3>'+(r.state==='won'?esc(r.champ)+' wins!':r.stake?'Canceled · Entries refunded':'Canceled')+'</h3>'
 if(r.mine&&r.state!=='void')h+=button('roomchat','Table chat')
 let round=0
 if(r.bracket)for(const b of r.bracket){
  if(round!==b.r){round=b.r;h+='<h2>'+(2**round===r.cap?'Final':'Round '+round)+'</h2>'}
  h+='<div class="bracket"><div class="item"><div class="'+(b.w===0?'win':'')+'">'+esc(b.a)+'</div>vs<div class="'+(b.w===1?'win':'')+'">'+esc(b.b)+'</div></div><span class="sub">'+(b.w==null?'Playing':esc(b.w?b.b:b.a)+' won · '+esc(b.reason))+'</span></div>'
 }
 $('room').innerHTML=h+'<details><summary>Table rules</summary>'+terms()+'</details>'
 if($('join'))$('join').onclick=()=>confirmSeat('join',r)
 if($('play'))$('play').onclick=()=>{start(k.s);if(k.prev&&k.q)replay=[k.prev,k.q]}
 if($('cancel'))$('cancel').onclick=()=>confirmAction('cancel')
 if($('roomchat'))$('roomchat').onclick=chat
 if($('share'))$('share').onclick=async()=>{
  try{
   if(navigator.share)await navigator.share({title:'Join a WBW table',text:mapName(r)+' · '+amount(r.stake)+' entry',url:link(r.id)})
   else{await navigator.clipboard.writeText(link(r.id));toast('Invite copied')}
  }catch(e){if(e.name!=='AbortError')modal('<h3>Invite link</h3><input type="text" readonly value="'+link(r.id)+'">')}
 }
}
function rackArgs(q){return {id:room.id,rack:room.rack.id,n:room.rack.s.n,q}}
async function receive(r,own=false){
 if(!room||room.id!==r.id||r.rev<room.rev)return
 const old=room.rack,k=r.rack
 if(!missing&&!own&&room.rev===r.rev)return
 room=r
 showChat()
 if(page==='room'){missing=false;renderRoom();return}
 if(!k||old.id!==k.id){showRoom(r);return}
 const changed=s.n!==k.s.n
 if(missing&&!changed&&k.result==null){missing=false;hud();draw();return}
 if(!own&&changed&&s.n+1===k.s.n&&k.q&&k.prev){
  replay=[k.prev,k.q]
  if(!missing&&!(await animate(...replay)))return
 }
 if(changed||missing||(k.result!=null&&s.winner===-1)){
  setShot(k.result==null?k.s:{...k.s,winner:k.result,msg:k.reason})
  if(k.result==null)showFoul()
 }
}
let fetching=false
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
  else if(!missing){toast('Connection lost · Retrying');missing=true;if(page==='match'){release();hud()}}
 }finally{fetching=false}
}
async function loop(){await poll();setTimeout(loop,page==='lobby'?9000:page==='room'&&!$('talk')?2700:1150)}
setTimeout(loop,1350);addEventListener('online',poll);document.addEventListener('visibilitychange',poll)
$('refresh').onclick=poll
for(const id of ['mine','open'])$(id).onclick=e=>{const t=e.target.closest('[data-room]');if(t)act('watch',{id:t.dataset.room})}
async function act(action,params){
 if(busy)return
 const token=epoch;busy=true;read++
 if($('ok')){$('ok').disabled=true;$('ok').textContent='Checking…'}
 try{
  const r=await rpc(action,params)
  if(epoch===token)showRoom(r)
 }catch(e){
  if(token!==epoch)return
  const safe=/Not enough spendable Gold|Table changed|Table unavailable|Only verified human accounts may wager|Table expired|Table limit reached|Finish an existing match first|Rack changed/i.exec(e.message)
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
 function preview(){const r=values();$('preview').textContent=Pool.maps[r.map].note+' · '+(r.stake?'Winner takes '+amount(r.stake*r.cap):'No Gold at stake')}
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
function showChat(){
 const msgs=room.chat||[],last=msgs.at(-1)
 if(!last)return
 if($('talk')){
  const box=$('talk')
  box.innerHTML=muted?'<p>Chat muted.</p>':msgs.map(m=>'<p><b class="'+(m.me?'own':'')+'">'+esc(m.by)+'</b> '+esc(m.text)+'</p>').join('')
  box.scrollTop=box.scrollHeight
 }else if(!muted&&last.i>seen&&!last.me&&seen>=0){
  if(page==='match')flash(last.by+' · '+last.text.slice(0,54),2200)
  $('chat').classList.add('unread')
 }
 seen=last.i
}
function chat(){
 modal('<div class="split"><h3>Table chat</h3>'+button('mute',muted?'Unmute':'Mute')+'</div><div id="talk"><p>Only the Generals at this table can read this.</p></div><div class="pats">'+['Nice shot!','Pure luck.','Call the medic.','Buy me a round?','GG'].map(t=>button('',t)).join('')+'</div><form class="row" id="send"><input type="text" id="msg" maxlength="180" autocomplete="off" placeholder="Talk to the table" aria-label="Message"><button class="gold">Send</button></form>')
 $('chat').classList.remove('unread');showChat()
 $('mute').onclick=()=>{muted=!muted;chat()}
 async function send(text){
  if(!text.trim()||chatBusy)return
  chatBusy=true;const id=room.id,el=$('msg')
  try{
   const r=await rpc('chat',{id,text})
   if(room?.id!==id)return
   if(el.value===text)el.value=''
   if(r.rev>=room.rev){room.chat=r.chat;showChat()}
  }catch{if(room?.id===id)toast('Message unconfirmed. Wait a moment and check chat.')}
  finally{chatBusy=false}
 }
 $('send').onsubmit=e=>{e.preventDefault();send($('msg').value)}
 sheet.querySelectorAll('.pats button').forEach(el=>el.onclick=()=>send(el.textContent))
}
$('chat').onclick=chat
const bgm=new Audio(),themeKey='pool-v1-'+(owner||'guest')
const bots=["Gloop","Musty","ConX"]
let skill=1
let music=true,level=1,cue=0,winRecorded=false,practiceMap=0
try{music=localStorage.poolMusic!=='off';level=Math.min(6,Math.max(1,Number(localStorage[themeKey])||1));cue=Number(localStorage[themeKey+'-cue'])||0}catch{}
if(cue<0||cue>=level||!Number.isInteger(cue))cue=0
bgm.preload='none';bgm.loop=true;bgm.volume=.18
let mixer
function volume(v){
 try{
  if(!mixer&&Sfx.ctx){
   const ctx=Sfx.ctx,source=ctx.createMediaElementSource(bgm)
   mixer=ctx.createGain();source.connect(mixer).connect(ctx.destination);bgm.volume=1
  }
  if(mixer)mixer.gain.setTargetAtTime(v,Sfx.ctx.currentTime,.06)
  else bgm.volume=v
 }catch{}
}
function playMusic(){
 if(!music||document.hidden||!bgm.paused)return
 if(!bgm.src)bgm.src='billiards.mp3'
 volume(.18)
 bgm.play().catch(()=>{})
}
addEventListener('pointerdown',playMusic,{passive:true})
document.addEventListener('visibilitychange',()=>document.hidden?bgm.pause():playMusic())
addEventListener('pagehide',()=>bgm.pause())
function menu(){
 const online=mode==='online',active=page==='match'
 modal('<small>The Rusty Lung · Cue level '+level+'</small><h3>'+(active?mapName(s):'Your locker')+'</h3>'+
 (active?'<p>'+Pool.maps[s.map].note+(online?' · Turn ends '+date(room.rack.deadline):'')+'</p>':'')+
 (active&&replay&&!paused?button('reviewShot','Replay last shot'):'')+button('book','How to play')+
 '<div class="split">'+button('music','Music '+(music?'on':'off'))+button('effects','Effects '+(Sfx.on?'on':'off'))+'</div>'+
 '<h2>Choose your cue</h2><div id="cues">'+Art.colors.map((c,i)=>'<button aria-label="'+['Maple','Jade','Burgundy','Cobalt','Amethyst','Imperial'][i]+'" data-color="'+i+'" '+(i>=level?'disabled':'')+'><span style="background:'+c+'"></span>'+(i>=level?'Lv '+(i+1):cue===i?'✓':'')+'</button>').join('')+'</div><p class="fine">Each win against a bot or an online opponent unlocks a new finish on this device. Every cue plays the same.</p>'+
 (active?button('leave',online?'Return to table room':'Leave practice')+(online&&room.rack.result==null&&!paused?button('resign','Resign this rack','danger'):''):''))
 $('music').onclick=()=>{music=!music;try{localStorage.poolMusic=music?'on':'off'}catch{}if(music)playMusic();else bgm.pause();menu()}
 $('effects').onclick=()=>{Sfx.toggle();menu()}
 $('book').onclick=rules
 $('cues').querySelectorAll('button').forEach(b=>b.onclick=()=>{cue=+b.dataset.color;try{localStorage[themeKey+'-cue']=cue}catch{}if(active)Art.setup(s.map,cue,radius());draw();menu()})
 if($('reviewShot'))$('reviewShot').onclick=playBack
 if($('leave'))$('leave').onclick=back
 if($('resign'))$('resign').onclick=()=>confirmAction('resign')
}
$('details').onclick=menu;$('exitTable').onclick=()=>{if(mode==='online'||s.winner>=0)return back()
 modal('<h3>Leave this rack?</h3><p>This game won’t be saved.</p>'+button('quit','Leave game','danger'),'Keep playing')
 $('quit').onclick=back
};$('locker').onclick=menu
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
function practice(m){
 const ai=m==='bot'
 const pick=ai?'<div id="rivals">'+bots.map((name,i)=>'<button id="ai'+i+'" aria-pressed="'+(i===skill)+'"><img src="'+faces[[5,8,2][i]]+'" alt=""><b>'+name+'</b><span>'+['Easy','Medium','Hard'][i]+'</span></button>').join('')+'</div>':'<p>Two players take turns on this device.</p>'
 modal('<small>Free game · No wagers</small><h3>'+(ai?'Play vs Bots':'Pass & Play')+'</h3>'+pick+'<h2>Choose a table</h2>'+Pool.maps.map((v,i)=>button('practice'+i,'<span class="preview scene'+i+'"></span><span>'+v.title+'<span class="sub">'+v.note+'</span></span><i>›</i>','map-choice')).join(''),'Back')
 if(ai)bots.forEach((_,i)=>$('ai'+i).onclick=()=>{
  skill=i;bots.forEach((_,j)=>$('ai'+j).setAttribute('aria-pressed',String(i===j)))
 })
 Pool.maps.forEach((v,i)=>$('practice'+i).onclick=()=>{practiceMap=i;local(m)})
}
$('bot').onclick=()=>practice('bot');$('local').onclick=()=>practice('local')
const invite=location.hash.slice(1)
lobby()
if(/^[0-9a-f-]{36}$/.test(invite)){
 history.replaceState(null,'','#'+invite)
 if(owner)act('watch',{id:invite})
 else modal('<h3>Table invitation</h3><p>Sign in to WBW, then reopen your invite link to see the table.</p>'+button('signin','Sign in','gold'))
 if($('signin'))$('signin').onclick=()=>location.assign('/')
}
})()
