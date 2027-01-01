'use strict'
const Art=(()=>{
 const table=document.getElementById('table'),cover=document.getElementById('cover'),m=matchMedia('(orientation:landscape) and (max-height:550px)')
 const imgs=faces.map(src=>Object.assign(new Image(),{src})),ids=[0,4,2,3,7,0,9,1,8,8,6,5,2,0,9,4],colors=['#fff9e9','#ffca31','#428aff','#ff493e','#b17bfa','#ff883e','#31d596','#b83468','#171823']
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
 function grad(g,...c){c.forEach((x,i)=>g.addColorStop(i/(c.length-1),x));return g}
 function dot(c,x,y,r,f){c.beginPath();c.arc(x,y,r,0,2*Math.PI);if(f){c.fillStyle=f;c.fill()}}
 function line(c,x,y,a,b,w,f){c.strokeStyle=f;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
 function ball(c,i,x,y,r,token=false){
  c.save();c.translate(x,y);c.scale(r/100,r/100)
  dot(c,2,9,101,'#02061788');dot(c,0,0,100,i>8?'#fff4d8':colors[i]);c.clip()
  if(i>8){c.fillStyle=colors[i-8];c.fillRect(-100,-57,200,114)}
  if(i&&i!==8){
   c.save();dot(c,-7,-7,token?64:75,'#eac77a');dot(c,-7,-7,token?61:71);c.clip()
   const im=imgs[ids[i]]
   if(im.naturalWidth)token?c.drawImage(im,-69,-69,124,124):c.drawImage(im,-80,-80,146,146)
   c.restore()
  }
  dot(c,0,0,100,grad(c.createRadialGradient(-32,-40,7,0,0,100),'#ffffff15','#ffffff00','#00000008','#04041488'))
  if(i){
   c.save();if(i!==8){c.translate(34,35);c.scale(token?.87:.66,token?.87:.66)}
   dot(c,0,0,62,'#15131b');dot(c,0,0,57,'#fff7e3')
   c.fillStyle='#080d18';c.font='bold '+(i>=10?78:96)+'px Arial';c.textAlign='center';c.fillText(i,0,i>=10?26:33);c.restore()
  }
  c.beginPath();c.ellipse(-45,-64,27,9,-.5,0,Math.PI*2);c.fillStyle='#ffffff83';c.fill()
  dot(c,-13,-76,5,'#fff9')
  c.lineWidth=3;c.strokeStyle='#ffffff57';c.beginPath();c.arc(0,0,94,3.8,5.45);c.stroke()
  if(i===0){for(const [u,v] of [[-27,30],[43,-13]])dot(c,u,v,8,'#9b3228')}
  c.restore()
 }
 const bg=canvas(1224,2304),b=bg.getContext('2d')
 function baize(c,w,h){
  c.fillStyle=grad(c.createRadialGradient(w*.5,h*.43,0,w*.5,h*.52,h*.69),'#238670','#0e6254','#02292c');c.fillRect(0,0,w,h)
  const grain=canvas(96,96),g=grain.getContext('2d')
  for(let i=0;i<4000;i++){g.fillStyle=Math.random()>.5?'#00000014':'#ffffff14';g.fillRect(Math.random()*96,Math.random()*96,.65,.65)}
  c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,w,h)
 }
 b.scale(3,3);b.translate(24,24)
 b.beginPath();b.roundRect(-23,-23,406,766,21);b.clip()
 const timber=grad(b.createLinearGradient(-24,-24,384,744),'#562a1a','#d89959','#402317','#76412d','#341c19')
 b.fillStyle=timber;b.fillRect(-24,-24,408,768)
 for(let j=0;j<120;j++){
  const d=Math.random()*23
  for(let x of [-24+d,361+d])line(b,x,0,x+Math.sin(j)*1.9,720,.2+Math.random()*.6,j%3?'#32160035':'#ffe8a31a')
  for(let y of [-24+d,361+d+360])line(b,0,y,360,y+Math.sin(j)*1.5,.45,'#32160039')
 }
 const brass=grad(b.createLinearGradient(0,0,360,720),'#925d26','#ffdc8d','#865427','#cc8750','#ffe8a5','#af7841')
 for(let d of [11,22]){b.beginPath();b.roundRect(-d,-d,360+2*d,720+2*d,d+2);b.lineWidth=1.4;b.strokeStyle=brass;b.stroke()}
 b.fillStyle='#021818';b.fillRect(-10,-10,380,740)
 baize(b,360,720)
 b.save()
 b.beginPath();b.rect(0,0,360,720);b.clip()
 b.fillStyle=grad(b.createRadialGradient(170,185,10,175,205,230),'#bfd55811','#fffba809','#0000');b.fillRect(0,0,360,720)
 b.fillStyle=grad(b.createRadialGradient(180,520,12,180,518,246),'#a4ffe316','#6afddd08','#0000');b.fillRect(0,0,360,720)
 b.lineWidth=4;b.shadowColor='#010c10';b.shadowBlur=47;b.strokeStyle='#031a1c';b.strokeRect(-2,-2,364,724);b.restore()
 function cushion(x,y,rot,dist){
  b.save();b.translate(x,y);b.rotate(rot)
  b.beginPath();b.moveTo(12,-10);b.lineTo(dist-12,-10);b.lineTo(dist-23,0);b.lineTo(23,0);b.closePath()
  b.fillStyle=grad(b.createLinearGradient(0,-10,0,1),'#05362f','#247968','#328d78','#14584e')
  b.shadowColor='#021011ab';b.shadowBlur=10;b.shadowOffsetY=5;b.fill();b.shadowBlur=b.shadowOffsetY=0
  line(b,23,-.6,dist-23,-.6,.9,'#76cab4aa')
  for(let i=1;i<=3;i++){
   b.save();b.translate(i*90,-16.3);b.rotate(Math.PI/4);b.fillStyle='#311e14';b.fillRect(-2.8,-2.8,5.6,5.6);b.fillStyle='#ffe6a5';b.fillRect(-2,-2,4,4);b.restore()
  }
  b.restore()
 }
 cushion(0,0,0,360);cushion(360,720,Math.PI,360)
 for(let y of [0,360]){cushion(360,y,Math.PI/2,360);cushion(0,y+360,-Math.PI/2,360)}
 for(const [x,y] of Pool.holes){
  b.save();b.translate(x,y)
  b.fillStyle=grad(b.createLinearGradient(-24,-22,22,24),'#805023','#efca7a','#a16c3b','#674120','#eebd73')
  b.beginPath();b.roundRect(-23,-23,46,46,16);b.fill()
  dot(b,0,0,21,'#2d1712')
  dot(b,0,0,19,grad(b.createLinearGradient(-5,-16,4,17),'#0f0909','#492a21','#2d1915'))
  dot(b,0,0,19,grad(b.createRadialGradient(0,-4,2,0,-1,19),'#010306','#02080b','#13171a'))
  b.lineWidth=.8;b.strokeStyle='#b7925e91';b.beginPath();b.arc(0,0,20,0,Math.PI);b.stroke()
  b.restore()
 }
 b.save();b.translate(180,360);b.globalAlpha=.15
 b.strokeStyle='#ceebc2';b.lineWidth=1
 for(let r of [62,66]){for(let start of [.38,Math.PI+.38]){b.beginPath();b.arc(0,0,r,start,start+Math.PI-.76);b.stroke()}}
 for(let y of [-24,24])line(b,-52,y,52,y,1,'#d1ebcf')
 b.fillStyle='#def1cc';b.textAlign='center';b.font='bold 21px Georgia';b.fillText('THE RUSTY LUNG',0,7)
 b.font='bold 12px Georgia';b.fillText('W B W',0,43)
 b.font='bold 20px Georgia';b.fillText('⚓︎',0,-33)
 for(const x of [-114,114])b.fillText('◆',x,7)
 b.restore()
 line(b,0,531,360,531,.8,'#eee9b533');dot(b,180,531,3,'#eee9b577');dot(b,180,205,3,'#eee9b577')
 let map=0,cue=0,R=16
 const colorsCue=['#edc388','#52f0ab','#ef6266','#67adff','#cd9aff','#fff5b2']
 const scenes=[bg]
 for(let i=1;i<3;i++){
  const sc=canvas(1224,2304),c=sc.getContext('2d')
  c.filter='hue-rotate('+(i===1?43:147)+'deg)';c.drawImage(bg,0,0);c.filter='none'
  c.scale(3,3);c.translate(24,24)
  c.textAlign='center';c.font='bold 14px Georgia';c.fillStyle='#ffedbf88'
  c.fillText(i===1?'GALE PIER   ·   WIND  →':'FORT TILT   ·   SLOPE  ↙',180,485)
  for(const [x,y,r] of Pool.maps[i].posts){
   dot(c,x,y+3,r+1,'#090b16aa');dot(c,x,y,r,grad(c.createLinearGradient(x-r,y-r,x+r,y+r),'#583b25','#ffdc89','#ad622d'));dot(c,x,y,21,'#422439');dot(c,x,y,18,'#ad5e34');c.fillText('◆',x,y+5)
  }
  scenes.push(sc)
 }
 const sprites=[]
 function poster(){
  const c=cover.getContext('2d');baize(c,1040,470)
  c.save();c.translate(512,-11);c.rotate(-.16)
  for(const x of [0,19]){c.fillStyle=grad(c.createLinearGradient(x,0,x+15,0),'#462016','#edbe7d','#7b4023');c.fillRect(x,-30,15,640)}
  c.restore()
  for(let [x,y,i,r] of [[1000,224,1,124],[788,118,13,115],[633,288,8,140],[882,318,11,150]]){
   c.save();c.shadowBlur=40;c.shadowOffsetY=18;c.shadowColor='#000';dot(c,x,y,r,'#020812');c.restore();ball(c,i,x,y,r)
  }
  c.fillStyle=grad(c.createLinearGradient(0,0,700,0),'#081824cc','#07161688','#0000');c.fillRect(0,0,1040,470)
  for(let i=0;i<16;i++){const a=canvas(128,128);ball(a.getContext('2d'),i,64,60,58,true);sprites[i]=a}
 }
 poster();const ready=Promise.allSettled(imgs.map(a=>a.decode())).then(poster)
 function guide(c,a,{state,modern,kitchen,angle,power,target,place,wind,jump,opening,tip=[],drawback=0}){
  const D=2*R,[x,y]=a[0],dx=Math.cos(angle),dy=Math.sin(angle)
  if(kitchen){
   c.save();c.fillStyle=place?'#6efccb4d':'#04193244';c.fillRect(0,Pool.line,360,720-Pool.line)
   line(c,0,Pool.line,360,Pool.line,2,'#ffe090')
   for(const u of [26,334]){
    c.beginPath();c.moveTo(u-6,Pool.line+17);c.lineTo(u,Pool.line+9);c.lineTo(u+6,Pool.line+17)
    c.strokeStyle='#ffe090';c.lineWidth=2;c.stroke()
   }
   c.restore()
  }
  if(place){dot(c,x,y,22,'#fff3');c.strokeStyle='#fff';c.lineWidth=2;c.stroke();return}
  const fresh=state?.cloth===2
  const f=Pool.jumpTicks(power*10,jump,fresh),speed=Pool.launch(power*10,jump,fresh,opening&&R===16)
  let land=null,jumpInfo=null,hit=0,stop=false,ox=x,oy=y,ux=dx,uy=dy
  // Simulate just the airborne part, using the exact shot inputs including
  // rounded direction, spin, wind, posts, placement and both substeps.
  if(f&&state){
   const q=[Math.round(Math.atan2(dy,dx)*1e5),power*10,Math.round(x),Math.round(y),tip[0]||0,tip[1]||0,jump]
   if(Pool.mustCall(state))q.push(0)
   const sim=Pool.fire(state,q)
   const over=new Set(),cleared=[]
   jumpInfo={cleared,short:Pool.height(Math.floor(f/2),f)<D}
   for(let j=1;j<=f;j++){
    sim.step()
    if(!sim.a[0]){stop=true;break}
    const [bx,by]=sim.a[0]
    ox=bx;oy=by
    if(sim.first){hit=sim.first;jumpInfo.clipped=hit;stop=true;break}
    if(sim.events.some(ev=>ev[1]===2)){stop=true;break}
    for(let i=1;i<a.length;i++)if(a[i]){
     const d=(bx-a[i][0])**2+(by-a[i][1])**2
     if(d<D*D)over.add(i)
     else if(over.delete(i))cleared.push(i)
    }
   }
   if(!stop){
    land=[ox,oy]
    const [vx,vy]=sim.v[0],norm=Math.hypot(vx,vy)
    if(norm){ux=vx/norm;uy=vy/norm}else stop=true
   }
  }
  let t=stop?0:Math.min(((ux>0?360-R:R)-ox)/ux||Infinity,((uy>0?720-R:R)-oy)/uy||Infinity)
  if(!stop){
   a.forEach((p,i)=>{if(!p||!i)return
    const u=p[0]-ox,v=p[1]-oy,l=u*ux+v*uy,h=D*D-(u*uy-v*ux)**2
    if(l>0&&h>0&&l-Math.sqrt(h)<t){t=Math.max(0,l-Math.sqrt(h));hit=i}
   })
   for(const [px,py,r] of Pool.maps[map].posts){
    const u=px-ox,v=py-oy,l=u*ux+v*uy,h=(R+r)**2-(u*uy-v*ux)**2
    if(l>0&&h>0&&l-Math.sqrt(h)<t){t=Math.max(0,l-Math.sqrt(h));hit=0}
   }
  }
  // The pull preview uses the same slide-to-roll transition as the shot.
  const short=!!(drawback&&!wind&&!map&&!f&&hit&&Pool.reach(speed,tip[1]||0,fresh)+1<t)
  const u=ox+t*ux,v=oy+t*uy,zone=kitchen&&(dy>=0||!!hit&&a[hit][1]>Pool.line),ok=!zone&&(!hit||(target<0?hit!==8:target===Pool.group(hit))),color=ok&&!short?'#ffe194':'#ffa191'
  line(c,x,y,u,v,2,'#051f1e55');c.setLineDash([5,4]);line(c,x,y,u,v,1.5,'#fffbdccc');c.setLineDash([])
  dot(c,u,v,R,'#ffffff20');c.lineWidth=1.6;c.strokeStyle=color;c.stroke()
  if(hit){
   const [j,k]=a[hit],nx=(j-u)/D,ny=(k-v)/D,proj=dx*nx+dy*ny
   const normal=Math.max(0,proj*.985)
   const slide=modern?Pool.throwSpeed((tip[0]||0)*.00165*Math.pow(.997,Math.max(0,t/speed-f)),normal,1):0
   const throwRatio=normal?slide/normal:0
   line(c,j,k,j+(nx+ny*throwRatio)*70,k+(ny-nx*throwRatio)*70,2.6,color)
   const roll=Pool.impactRoll(speed,tip[1]||0,t,fresh)
   const offset=roll*proj*.32
   c.beginPath();c.moveTo(u,v)
   c.quadraticCurveTo(u+(dx-nx*proj-ny*slide)*27,v+(dy-ny*proj+nx*slide)*27,u+(dx-nx*proj+nx*offset-ny*slide)*55,v+(dy-ny*proj+ny*offset+nx*slide)*55)
   c.lineWidth=1.8;c.strokeStyle='#f7fbf7ca';c.stroke()
  }
  if(jumpInfo){
   for(const i of jumpInfo.cleared){
    dot(c,...a[i],R+4);c.lineWidth=2;c.strokeStyle='#8fffe2';c.stroke()
   }
   if(land){dot(c,...land,8,'#8fffe2');dot(c,...land,4,'#183c42')}
  }
  c.save();c.translate(x,y);c.rotate(angle);c.translate(-R-3-(1-wind)*drawback*.83,(tip[0]||0)*R*.005)
  c.beginPath();c.moveTo(0,-3.2);c.lineTo(0,3.2);c.lineTo(-305,9);c.lineTo(-305,-9);c.closePath()
  c.shadowColor='#000a';c.shadowBlur=12;c.shadowOffsetY=8;c.fillStyle='#140d08';c.fill();c.shadowBlur=c.shadowOffsetY=0;c.clip()
  c.fillStyle=colorsCue[cue];c.fillRect(-340,-8,340,16)
  c.fillStyle='#351909';c.fillRect(-340,-9,226,18)
  for(const x of [-116,-120,-135,-139,-165,-168,-188,-201,-205,-268]){
   c.fillStyle='#efbd65';c.fillRect(x,-7,2,14)
  }
  c.fillStyle='#fcf5d5';c.fillRect(-12,-7,10,14);c.fillStyle='#75cfe6';c.fillRect(-3,-7,3,14)
  c.fillStyle=grad(c.createLinearGradient(0,-4,0,4),'#140800b3','#ffffff70','#0000','#16060466','#130501af')
  c.fillRect(-340,-8,340,16);c.restore()
  return {hit,ok,short,zone,jumpInfo,land}
 }
 function draw(a,aim,z=0,falls=[],rolling=null){
  const w=m.matches?2304:1224
  if(table.width!==w){table.width=w;table.height=m.matches?1224:2304}
  const c=table.getContext('2d');c.save();c.clearRect(0,0,table.width,table.height)
  if(m.matches){c.translate(0,1224);c.rotate(-Math.PI/2)}
  c.drawImage(scenes[map],0,0);c.scale(3,3);c.translate(24,24)
  const marker=aim?.mark??aim?.call
  if(aim?.mark!=null)aim=null
  let contact
  if(aim&&a[0]){
   contact=guide(c,a,aim)
   if(!aim.place&&(aim.teach||aim.turning||aim.locked)&&!aim.drawback){
    c.save();c.translate(...a[0]);c.rotate(aim.angle)
    c.lineWidth=1.8;c.lineCap='round';c.strokeStyle='#fdf1c0bd'
    if(!aim.locked)for(const sign of [-1,1]){
     c.beginPath();c.arc(0,0,86,Math.PI+.14*sign,Math.PI+.5*sign,sign<0);c.stroke()
     c.beginPath();c.moveTo(-83,-40*sign);c.lineTo(-75,-43*sign);c.lineTo(-73,-34*sign);c.stroke()
    }
    for(let i=0;i<2;i++){
     c.beginPath();c.moveTo(-103-8*i,-12);c.lineTo(-111-8*i,0);c.lineTo(-103-8*i,12);c.stroke()
    }
    c.restore()
   }
  }
  if(aim?.drawback&&!aim.wind){
   const [cx,cy]=a[0]
   const arc=aim.drawback*.02*Math.PI
   c.save();c.translate(cx,cy);c.rotate(aim.angle+Math.PI/2);c.lineWidth=3
   c.strokeStyle='#092323b0';c.beginPath();c.arc(0,0,R+6,0,Math.PI*2);c.stroke()
   c.strokeStyle=aim.drawback===100?'#ffce71':'#9affd9';c.lineCap='round'
   c.beginPath();c.arc(0,0,R+6,-Math.PI/2,-Math.PI/2+arc);c.stroke()
   c.restore()
  }
  // Mark playable balls with small brass brackets once groups are assigned.
  if(aim&&aim.target>=0&&!aim.place&&!aim.drawback&&!aim.wind){
   c.save();c.lineCap='round';c.lineWidth=1.9;c.strokeStyle='#ffe8a6df'
   a.forEach((p,i)=>{
    if(!p||!i||Pool.group(i)!==aim.target)return
    for(const start of [.55,3.69]){
     c.beginPath();c.arc(...p,R+2,start,start+.5);c.stroke()
    }
   })
   c.restore()
  }
  if(marker!=null&&!aim?.place){
   c.save()
   Pool.holes.forEach(([x,y],i)=>{
    const chosen=i===marker
    if(marker>=0&&!chosen)return
    c.save();c.translate(x,y);if(m.matches)c.rotate(Math.PI/2)
    dot(c,0,0,20,chosen?'#074c40':'#111928');c.lineWidth=chosen?4:2;c.strokeStyle=chosen?'#8fffe4':'#ffdc90';c.stroke()
    c.fillStyle=chosen?'#c5ffef':'#ffe1a6';c.font='bold 18px system-ui';c.textAlign='center';c.fillText(chosen?'✓':String(i+1),0,6)
    c.restore()
   })
   c.restore()
  }
  for(const [i,x,y,t] of falls){
   const r=R*(1-t)
   c.drawImage(sprites[i],x-r,y-r,r*2,r*2)
  }
  // Paint the airborne cue last, above the balls it clears.
  for(let n=0;n<a.length;n++){
   const i=z?(n+1)%a.length:n,p=a[i]
   if(!p)continue
   c.save();c.translate(...p);c.scale(R/12,R/12)
   if(!i&&z){
    dot(c,0,0,13,'#03141680')
    c.translate(0,-z*.35);c.scale(1+z*.006,1+z*.006)
   }
   if(m.matches)c.rotate(Math.PI/2)
   dot(c,1,2.5,14,grad(c.createRadialGradient(1,2.5,7,1,2.5,14),'#011719ab','#01050685','#0000'))
   if(rolling&&rolling[i]){
    const [angle,t]=rolling[i]
    c.save();dot(c,0,0,12);c.clip();c.rotate(angle)
    c.fillStyle=i>8?'#fff2db':colors[i];c.fillRect(-12,-12,24,24)
    if(i>8){c.fillStyle=colors[i-8];c.fillRect(-12,-6,24,12)}
    c.translate(12*Math.sin(t),0);c.scale(Math.abs(Math.cos(t)),1);c.rotate(-angle)
    if(i&&Math.cos(t)<0) {dot(c,0,0,7,'#fff4dc');c.fillStyle='#12100f';c.font='bold 10px Arial';c.textAlign='center';c.fillText(i,0,3.5)}
    else if(!i){dot(c,0,0,1.5,'#bd3938')}
    else c.drawImage(sprites[i],-13.24,-12.4,26.48,26.48)
    c.restore()
    dot(c,0,0,12,grad(c.createRadialGradient(-3,-4,0,0,0,12),'#fff3','#0000','#0006'))
    dot(c,-5,-7,1.6,'#fff9')
   }else c.drawImage(sprites[i],-13.24,-12.4,26.48,26.48)
   c.restore()
  }
  c.restore()
  return contact
 }
 function point(e){let r=table.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
  return m.matches?[384-408*y,768*x-24]:[408*x-24,768*y-24]}
 return {draw,point,ready,sprites,ids,colors:colorsCue,setup(m,q,r=16){R=r;map=m||0;cue=q;document.documentElement.style.setProperty('--cue',colorsCue[cue])}}
})()
