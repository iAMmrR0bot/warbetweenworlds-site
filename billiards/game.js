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
 $('flash').textContent=text;$('flash').hidden=false;clearTimeout(flashTimer)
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
 stroke=null;keyboard=false
 epoch++;read++;page=next;clearTimeout(botTimer);paused=false;busy=false;missing=false
 $('clip').hidden=true;sheet.close();$('notice').hidden=true;$('flash').hidden=true
 for(const id of ['match','room','lobby'])$(id).hidden=id!==next
 document.body.classList.toggle('playing',next==='match')
 scrollTo(0,0)
}
function rules(){
 const roster=Art.sprites.slice(1).map((a,i)=>'<div><img src="'+a.toDataURL()+'" alt="">'+(i+1)+' · '+name(i+1)+'</div>').join('')
 modal('<small>The Rusty Lung · House rules</small><h3>Sink your seven. Then the 8.</h3>'+
 '<p><b>1. Break.</b> Grab the cue and swing it sideways to aim. Pull back and release to shoot. Pull farther for more power. To cancel, ease the stick back to zero. Near a rail, pull left and release on the cue below. Pocket a ball to keep playing. An 8 on the break goes back on the table.</p>'+
 '<p><b>2. Pick a side.</b> After the break, the first ball legally sunk assigns solids (1–7) or stripes (9–15). While open, hit either group first. Keep shooting when you sink one of yours.</p>'+
 '<p><b>3. Avoid fouls.</b> Hit your group first, then pocket a ball or send any ball to a cushion. Miss, hit the wrong group first or sink the white ball (scratch) and your rival can move it anywhere.</p>'+
 '<p><b>4. Finish.</b> Clear your group, then sink the 8 on a separate, legal shot in any pocket. Sink it early or foul while pocketing it and you lose.</p>'+
 '<details><summary>Shot guide, spin & jumps</summary><p>Tap a ball to aim at its center or drag on the felt. The ring marks first contact. Gold shows the target’s path and white shows the cue ball’s deflection. Small gold arcs mark your remaining balls. Red warns of a wrong first hit. The guide estimates direction, not distance. Tap + or − for tiny changes.</p><p>High contact follows the target. Low draws back. Left or right changes rail rebounds. A jump needs power. The mint dot estimates landing on clear felt. Clipping a ball on the way up still counts.</p></details>'+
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
 stroke=null;keyboard=false;s=next;Art.setup(s.map,cue,radius());paused=false;missing=false;place=false;spin=[0,0,0];power=s.n?56:90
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
 if(!mine()&&mode==='bot')botTimer=setTimeout(bot,950)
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
 }
 const goal=g===2?'Sink the 8':g<0?'Hit either group':g?'Hit stripes first':'Hit solids first'
 let hint=!s.n?'Turn the cue to aim · Pull back and release':place?'Tap clear felt to place the white ball':s.hand?s.msg+' · Ball in hand':goal
 if(mode==='local')hint=people[s.side]+' · '+(s.n?hint:'Turn the cue to aim')
 if(s.map&&s.n&&mine()&&!place&&!s.hand)hint=(s.map===1?'Wind →':'Slope ↙')+' · '+(s.n?goal:'Break')
 if(!mine())hint=people[s.side]+(mode==='bot'?' is lining up a shot…':' to shoot')
 if(s.winner>=0)hint=people[s.winner]+' wins'
 $('info').dataset.hint=missing?'Reconnecting · Checking last shot…':paused?'Balls in motion…':hint
 for(const id of ['minus','plus','stroke','spin'])$(id).disabled=!ready
 $('stroke').disabled=!ready||place;meter()
 $('hand').hidden=!s.hand||!ready;$('hand').textContent=place?'Aim':'Move cue'
 $('spin').textContent=spin[2]?'Jump':spin[0]||spin[1]?'◉ Spin':'◉ Spin & jump'
 $('spin').classList.toggle('tuned',spin.some(Boolean))

}
const guide=(wind=0)=>({angle,opening:!s.n,teach:!s.n&&!stroke,turning:stroke?.kind==="turn",power:stroke?.travel||power,place,target:Pool.target(s),jump:spin[2],wind,drawback:stroke?.travel||0})
function draw(){
 if(page!=='match'||paused)return
 const contact=Art.draw(balls,can()?guide():null)
 const info=$('info')
 const wrong=contact&&!contact.ok
 info.classList.toggle('warning',!!wrong)
 if(wrong){
  const g=Pool.target(s)
  const need=g<0?'a solid or stripe':g===2?'the 8':g?'stripes':'solids'
  info.textContent='Foul risk · '+contact.hit+' first. Aim for '+need+'.'
 }else if(!load)info.textContent=info.dataset.hint||''
}
addEventListener('resize',draw);Art.ready.then(draw)
// Measure a circular drag relative to the cue ball. Turning and drawing the
// cue are separate gestures unless a turn stops and the user pulls straight out.
let stroke=null,keyboard=false,load=0
const radius=()=>s?.radius||12
function meter(force=0){
 const bar=$('stroke')
 load=force
 bar.style.setProperty('--back',force+'%')
 bar.style.setProperty('--peak',force+'%')
 $('reading').textContent=force?force+'%':''
 bar.classList.toggle('loaded',force>0)
 $('coach').textContent=place?'Tap a clear spot':!can()?'':force?'Release to shoot':'← Pull & release'
 if(page==='match'&&s){
  $('info').textContent=force?'Slide back to zero to cancel':$('info').dataset.hint||''
 }
}
function release(){
 stroke=null;keyboard=false
 if(page==='match'){meter();draw()}
}
function finishStroke(e){
 const a=stroke
 if(!a||a.id!==e.pointerId)return
 const f=a.travel
 const ok=can()&&f>0&&a.tag===epoch&&!sheet.open&&e.type==='pointerup'
 stroke=null;meter()
 if(ok)strike(f)
 else draw()
}
const delta=t=>Math.atan2(Math.sin(t),Math.cos(t))
function startStroke(e,onTable){
 if(!can()||stroke||place||!e.isPrimary||e.button!==0)return
 const el=e.currentTarget,[x,y]=Art.point(e),[cx,cy]=balls[0]
 const l=(cx-x)*Math.cos(angle)+(cy-y)*Math.sin(angle)
 const lateral=(cx-x)*Math.sin(angle)-(cy-y)*Math.cos(angle)
 const object=balls.some((p,i)=>i&&p&&Math.hypot(x-p[0],y-p[1])<=radius()+1)
 const scale=onTable?el.getBoundingClientRect().width/(el.width>1500?768:408):1
 if(onTable&&(l< -radius()||l>360||Math.abs(lateral)>Math.max(24/scale,Math.min(50,l*.33))||object))return false
 const r=Math.hypot(cx-x,cy-y),a0=Math.atan2(cy-y,cx-x),initial=angle
 const direct=r<=radius()+3
 el.setPointerCapture(e.pointerId)
 stroke={id:e.pointerId,el,travel:0,tag:epoch,kind:onTable?'decide':'pull',start:r}
 function move(ev){
  const a=stroke
  if(!a||a.id!==ev.pointerId||a.tag!==epoch||!can()||sheet.open)return
  const [px,py]=Art.point(ev),len=Math.hypot(cx-px,cy-py),theta=Math.atan2(cy-py,cx-px)
  const turn=delta(theta-a0)
  const out=(x-px)*Math.cos(initial)+(y-py)*Math.sin(initial)
  const across=Math.abs((x-px)*Math.sin(initial)-(y-py)*Math.cos(initial))
  if(a.kind==='decide'){
   if(Math.max(Math.abs(out),across)*scale<5)return
   if(out>1.65*across)a.kind='pull'
   else{a.kind='turn';a.prevTime=ev.timeStamp;a.prevTheta=theta;a.prevLen=len}
  }
  if(a.kind==='turn'){
   if(len<14)return
   // Only a distinct new pull following a pause can change aim into power.
   // A slow arc, a pause then finger-up or a radial drift cannot arm the shot.
   if(ev.type==='pointermove'&&ev.timeStamp-a.prevTime>170)a.anchor=[a.prevLen,a.prevTheta]
   if(a.anchor){
    const [base,dir]=a.anchor
    const side=Math.abs(delta(theta-dir))*len*scale
    if(side>6||len<base-5/scale)a.anchor=null
    else if((len-base)*scale>15&&ev.type==='pointermove'){
     a.kind='radial';a.start=base
    }
   }
   if(a.kind==='turn'){
    a.prevTime=ev.timeStamp;a.prevTheta=theta;a.prevLen=len
    angle=direct?theta:initial+turn;draw();return
   }
  }
  let distance=onTable?(a.kind==='radial'?len-a.start:out)*scale:a.clientX-ev.clientX
  if(!onTable&&Math.abs(ev.clientY-e.clientY)>72)distance=0
  if(onTable&&a.kind==='pull'&&across*scale>Math.max(24,distance))distance=0
  const span=onTable?Math.min(94,Math.max(61,95*scale)):Math.min(135,el.clientWidth*.64)
  a.travel=distance<9?0:Math.min(100,Math.round(6+94*(distance-9)/Math.max(15,span-9)))
  meter(a.travel);draw()
 }
 stroke.clientX=e.clientX
 el.onpointermove=move
 el.onpointerup=ev=>{if(stroke?.travel)move(ev);finishStroke(ev)}
 el.onpointercancel=el.onlostpointercapture=()=>{if(stroke?.el===el)release()}
 return true
}
$('stroke').onpointerdown=e=>startStroke(e,false)
$('stroke').onkeydown=e=>{
 if(!can()||place||stroke&&!keyboard)return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();keyboard=true
  const travel=Math.min(100,Math.max(0,load+(e.key==='ArrowLeft'?10:-10)))
  stroke={travel};meter(travel);draw()
 }
 if(e.key==='Enter'&&keyboard&&load){e.preventDefault();const f=load;release();strike(f)}
 if(e.key==='Escape')release()
}
$('stroke').onblur=()=>{if(keyboard)release()}
addEventListener('blur',release)
addEventListener('resize',release)
document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
$('hand').onclick=()=>{place=!place;hud();draw()}
function nudge(d){if(can()&&!stroke){place=false;angle+=d*.0028;hud();draw()}}
for(const [id,d] of [['minus',-1],['plus',1]]){
 let hold
 $(id).onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);hold=setTimeout(()=>hold=setInterval(()=>nudge(d),42),340)}
 $(id).onlostpointercapture=()=>clearTimeout(hold)
 $(id).onclick=()=>nudge(d)
}
$('table').onpointerdown=e=>{
 if(!can()||!e.isPrimary||stroke||e.button!==0)return
 if(startStroke(e,true))return
 const el=e.currentTarget;el.onlostpointercapture=null;el.onpointercancel=null;el.setPointerCapture(e.pointerId)
 const [cx,cy]=balls[0],moving=place,state=s
 let behind=false,valid=false
 function point(ev){
  if(!can()||stroke||!el.hasPointerCapture(ev.pointerId)||page!=='match'||s!==state||sheet.open)return
  let [x,y]=Art.point(ev)
  if(e===ev&&!moving){
   const near=balls.find((p,i)=>p&&i&&Math.hypot(x-p[0],y-p[1])<radius()+2)
   if(near)[x,y]=near
  }
  if(moving){
   const a=Math.round(x),b=Math.round(y)
   valid=Pool.legal(balls,a,b,Pool.maps[s.map],radius())
   if(valid){balls[0]=[a,b];draw()}
   return
  }
  const dx=x-cx,dy=y-cy
  if(Math.hypot(dx,dy)<radius())return
  const dir=Math.atan2(dy,dx)
  if(e===ev)behind=Math.cos(dir-angle)<-.93&&Math.hypot(dx,dy)<175&&!balls.some((p,i)=>i&&p&&Math.hypot(p[0]-x,p[1]-y)<18)
  angle=dir+(behind?Math.PI:0);draw()
 }
 point(e);el.onpointermove=point
 el.onpointerup=()=>{if(moving&&can()&&s===state){if(valid)place=false;else flash('Choose a clear spot');hud();draw()}}
}
$('spin').onclick=()=>{
 if(!can())return
 let [x,y,h]=spin
 modal('<small>Strike point</small><h3 id="readout"></h3><p>Tap the white ball. High follows, low draws back. Side spin changes the bounce off the rail.</p><div id="contact"><span id="tip"></span></div><label>Jump <output id="height"></output><input type="range" id="lift" min="0" max="100" value="'+h+'"></label><p id="jumpTip"></p>'+button('apply','Set shot','gold')+button('zero','Center & reset'),'Cancel')
 function show(){
  $('tip').style.left=50+x*.42+'%';$('tip').style.top=50-y*.42+'%'
  $('readout').textContent=[y>5?'Follow':y< -5?'Draw':'',x>5?'Right':x< -5?'Left':''].filter(Boolean).join(' · ')||'Center'
  $('height').textContent=h?h+'%':'Off'
  $('jumpTip').textContent=!h?'For your first game, leave jump off.':Pool.jumpTicks(power*10,h)<(radius()===16?45:39)?'Too low to clear a full ball. Increase power or jump.':'Mint dot marks landing. Leave room to take off and land.'
 }
 const el=$('contact')
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);el.onpointermove(e)}
 el.onpointermove=e=>{
  if(!el.hasPointerCapture(e.pointerId))return
  const r=el.getBoundingClientRect(),a=e.clientX-r.x-r.width/2,b=r.y+r.height/2-e.clientY,k=Math.max(1,Math.hypot(a,b)/70)
  x=Math.round(a*1.41/k);y=Math.round(b*1.41/k);show()
 }
 $('lift').oninput=e=>{h=+e.target.value;show()}
 $('zero').onclick=()=>{x=y=h=0;$('lift').value=0;show()}
 $('apply').onclick=()=>{spin=[x,y,h];sheet.close();hud();draw()};show()
}
function strike(strength){
 power=strength
 if(!can())return
 if(place){place=false;hud();draw();return}
 shoot([Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))*1e5),power*10,...balls[0].map(Math.round),...spin])
}
function animate(before,q,review=false){
 const token=epoch,sim=Pool.fire(before,q),start=performance.now(),falls=[],sunk=[]
 const rolls=[],previous=sim.a.map(p=>p&&p.slice())
 let ticks=0,hit=false,film=[],endTick=0,focus=null
 paused=true;hud()
 const aim={opening:!before.n,angle:q[0]/1e5,power:q[1]/10,wind:0,jump:q[6]||0,target:Pool.target(before)}
 return new Promise(resolve=>{
  function frame(now){
   if(epoch!==token){volume(.18);return resolve(null)}
   const windup=review||mode==='online'&&before.side!==seat()||mode==='bot'&&before.side===1?240:80
   const elapsed=now-start-windup
   if(elapsed<0){aim.wind=(1+elapsed/windup)**3;aim.drawback=aim.power;Art.draw(sim.a,aim);requestAnimationFrame(frame);return}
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
async function shoot(q){
 const tag=epoch,before=s,online=mode==='online'
 read++;replay=[s,q]
 const result=online?rpc('shoot',rackArgs(q)).catch(()=>null):null
 const next=await animate(s,q)
 if(epoch!==tag||!next)return
 if(online){
  $('info').classList.remove('warning');$('info').textContent='Confirming shot…'
  const r=await result
  if(epoch!==tag)return
  paused=false
  if(!r){missing=true;hud();poll();return}
  receive(r,true)
 }else{setShot(next);if(next.winner<0&&next.hand)flash(next.msg+' · Ball in hand',1900)}
}
function playBack(){
 if(!replay||paused)return
 sheet.close();clearTimeout(botTimer);const tag=epoch;read++
 animate(...replay,true).then(()=>{if(tag!==epoch)return;paused=false;hud();draw();if(s.winner>=0)endCard();else if(mode==='bot'&&!mine())bot()})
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
  if(k.result==null&&s.hand)flash(s.msg+' · Ball in hand',1900)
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
