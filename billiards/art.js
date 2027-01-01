'use strict'
const Art=(()=>{
 const table=document.getElementById('table'),cover=document.getElementById('cover'),m=matchMedia('(orientation:landscape) and (max-height:550px)')
 const imgs=faces.map(src=>Object.assign(new Image(),{src})),ids=[0,4,2,3,7,0,9,1,8,8,6,5,2,0,9,4],colors=['#fff9e9','#ffca31','#428aff','#ff493e','#b17bfa','#ff883e','#31d596','#b83468','#171823']
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
 function grad(g,...c){c.forEach((x,i)=>g.addColorStop(i/(c.length-1),x));return g}
 function dot(c,x,y,r,f){c.beginPath();c.arc(x,y,r,0,2*Math.PI);if(f){c.fillStyle=f;c.fill()}}
 function line(c,x,y,a,b,w,f){c.strokeStyle=f;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
 function ball(c,i,x,y,r){
  c.save();c.translate(x,y);c.scale(r/100,r/100)
  dot(c,2,9,101,'#02061788');dot(c,0,0,100,i>8?'#fff4d8':colors[i]);c.clip()
  if(i>8){c.fillStyle=colors[i-8];c.fillRect(-100,-63,200,126)}
  if(i&&i!==8){
   c.save();dot(c,-7,-7,75,'#eac77a');dot(c,-7,-7,71);c.clip()
   const im=imgs[ids[i]]
   if(im.naturalWidth)c.drawImage(im,-80,-80,146,146)
   c.restore()
  }
  dot(c,0,0,100,grad(c.createRadialGradient(-32,-40,7,0,0,100),'#ffffff15','#ffffff00','#00000008','#04041488'))
  if(i){
   c.save();if(i!==8){c.translate(46,42);c.scale(.66,.66)}
   dot(c,0,0,62,'#15131b');dot(c,0,0,57,'#fff7e3')
   c.fillStyle='#080d18';c.font='bold '+(i>=10?72:94)+'px Arial';c.textAlign='center';c.fillText(i,0,i>=10?26:33);c.restore()
  }
  c.beginPath();c.ellipse(-45,-64,27,9,-.5,0,Math.PI*2);c.fillStyle='#ffffff83';c.fill()
  dot(c,-13,-76,5,'#fff9');c.restore()
 }
 const bg=canvas(1224,2304),b=bg.getContext('2d')
 function baize(c,w,h){
  c.fillStyle=grad(c.createRadialGradient(w*.5,h*.43,0,w*.5,h*.52,h*.69),'#227d71','#0f6056','#032e32');c.fillRect(0,0,w,h)
  const grain=canvas(96,96),g=grain.getContext('2d')
  for(let i=0;i<4000;i++){g.fillStyle=Math.random()>.5?'#00000014':'#ffffff14';g.fillRect(Math.random()*96,Math.random()*96,.65,.65)}
  c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,w,h)
 }
 b.scale(3,3);b.translate(24,24)
 b.beginPath();b.roundRect(-23,-23,406,766,21);b.clip()
 b.fillStyle=grad(b.createLinearGradient(0,0,360,720),'#bf8646','#502415','#9f5a31','#492319','#ae6c39');b.fillRect(-24,-24,408,768)
 for(let j=0;j<50;j++){
  const d=Math.random()*20
  for(let x of [-22+d,362+d])line(b,x,0,x+.7,720,.5,'#33170447')
  for(let y of [-22+d,722+d])line(b,0,y,360,y+.7,.5,'#33170447')
 }
 for(let d of [9,21]){b.beginPath();b.roundRect(-d,-d,360+2*d,720+2*d,d);b.lineWidth=1;b.strokeStyle='#f4c978';b.stroke()}
 b.fillStyle='#05423b';b.fillRect(-8,-8,376,736);baize(b,360,720)
 b.strokeStyle='#88c9a966';b.strokeRect(0,0,360,720)
 for(let i=1;i<8;i++)if(i!==4)for(let j of [-15,375]){
  const diamond=(x,y)=>{b.save();b.translate(x,y);b.rotate(Math.PI/4);b.fillStyle='#ffe19e';b.fillRect(-2,-2,4,4);b.restore()}
  diamond(j,i*90);if(i<4)diamond(i*90,j<0?j:j+360)
 }
 for(let [x,y] of Pool.holes){
  dot(b,x,y,22,grad(b.createLinearGradient(x-15,y-15,x+15,y+15),'#784524','#f8d68c','#915023'))
  dot(b,x,y,19,'#2a1918');dot(b,x,y+1,16,grad(b.createLinearGradient(x,y-13,x,y+17),'#000','#101615'))
 }
 b.fillStyle='#e9e8bc38';b.textAlign='center';b.font='bold 21px Georgia';b.fillText('THE RUSTY LUNG',180,368);b.font='13px Georgia';b.fillText('◆   W B W   ◆',180,390)
 line(b,0,540,360,540,.8,'#eee9b533');dot(b,180,540,3,'#eee9b577');dot(b,180,197,3,'#eee9b577')
 let map=0,cue=0
 const colorsCue=['#edc388','#52f0ab','#ef6266','#67adff','#cd9aff','#fff5b2']
 const scenes=[bg]
 for(let i=1;i<3;i++){
  const sc=canvas(1224,2304),c=sc.getContext('2d')
  c.filter='hue-rotate('+(i===1?43:147)+'deg)';c.drawImage(bg,0,0);c.filter='none'
  c.scale(3,3);c.translate(24,24)
  c.fillStyle='#04101ea6';c.fillRect(40,460,280,32);c.textAlign='center';c.font='bold 15px Georgia';c.fillStyle='#ffe7ad'
  c.fillText(i===1?'GALE PIER   ·   WIND  →':'FORT TILT   ·   SLOPE  ↙',180,481)
  for(const [x,y,r] of Pool.maps[i].posts){
   dot(c,x,y+3,r+1,'#090b16aa');dot(c,x,y,r,grad(c.createLinearGradient(x-r,y-r,x+r,y+r),'#583b25','#ffdc89','#ad622d'));dot(c,x,y,21,'#422439');dot(c,x,y,18,'#ad5e34');c.fillText('◆',x,y+5)
  }
  scenes.push(sc)
 }
 const sprites=[]
 function poster(){
  const c=cover.getContext('2d');baize(c,1040,470)
  for(let [x,y,i,r] of [[902,123,13,128],[653,186,8,142],[837,307,11,155]]){
   c.save();c.shadowBlur=40;c.shadowOffsetY=18;c.shadowColor='#000';dot(c,x,y,r,'#020812');c.restore();ball(c,i,x,y,r)
  }
  c.fillStyle=grad(c.createLinearGradient(0,0,700,0),'#081824cc','#07161688','#0000');c.fillRect(0,0,1040,470)
  for(let i=0;i<16;i++){const a=canvas(128,128);ball(a.getContext('2d'),i,64,60,58);sprites[i]=a}
 }
 poster();const ready=Promise.allSettled(imgs.map(a=>a.decode())).then(poster)
 function guide(c,a,{angle,power,target,place,wind,jump}){
  const [x,y]=a[0],dx=Math.cos(angle),dy=Math.sin(angle)
  if(place){dot(c,x,y,22,'#fff3');c.strokeStyle='#fff';c.lineWidth=2;c.stroke();return}
  const f=Pool.jumpTicks(power*10,jump),speed=power*.072,land=f*speed-.00625*f*(f-1)
  let t=Math.min(((dx>0?348:12)-x)/dx||Infinity,((dy>0?708:12)-y)/dy||Infinity),hit=0
  a.forEach((p,i)=>{if(!p||!i)return
   const u=p[0]-x,v=p[1]-y,l=u*dx+v*dy,h=576-(u*dy-v*dx)**2
   if(f&&l<=land+24){
     let clear=true
     for(let j=1;j<=f;j++)if((l-j*speed+.00625*j*(j-1))**2+Pool.height(j,f)**2<h){clear=false;break}
     if(clear&&l<=land) return
   }
   if(l>0&&h>0&&l-Math.sqrt(h)<t){t=Math.max(0,l-Math.sqrt(h));hit=i}
  })
  for(const [px,py,r] of Pool.maps[map].posts){
   const u=px-x,v=py-y,l=u*dx+v*dy,h=(12+r)**2-(u*dy-v*dx)**2
   if(l>0&&h>0&&l-Math.sqrt(h)<t){t=Math.max(0,l-Math.sqrt(h));hit=0}
  }
  const u=x+t*dx,v=y+t*dy,ok=!hit||(target<0?hit!==8:target===Pool.group(hit)),color=ok?'#ffe194':'#ffa191'
  c.setLineDash([6,5]);line(c,x,y,u,v,1.6,'#fff9');c.setLineDash([])
  dot(c,u,v,12,'#ffffff20');c.lineWidth=1.6;c.strokeStyle=color;c.stroke()
  if(hit){const [j,k]=a[hit];line(c,j,k,j+(j-u)*2.3,k+(k-v)*2.3,2.3,color)}
  if(f&&land<t){
   dot(c,x+land*dx,y+land*dy,8,'#8fffe2');dot(c,x+land*dx,y+land*dy,4,'#183c42')
  }
  c.save();c.translate(x,y);c.rotate(angle);c.translate(-15-(1-wind)*power*.32,0)
  line(c,-235,0,0,0,7,'#301910');line(c,-145,0,-2,0,5,colorsCue[cue]);line(c,-6,0,0,0,5,'#8dcfff')
  for(let l of [149,154,168,175])line(c,-l,0,2-l,0,7,'#ebb75d')
  c.restore()
 }
 function draw(a,aim,z=0,falls=[]){
  const w=m.matches?2304:1224
  if(table.width!==w){table.width=w;table.height=m.matches?1224:2304}
  const c=table.getContext('2d');c.save();c.clearRect(0,0,table.width,table.height)
  if(m.matches){c.translate(0,1224);c.rotate(-Math.PI/2)}
  c.drawImage(scenes[map],0,0);c.scale(3,3);c.translate(24,24)
  if(aim&&a[0])guide(c,a,aim)
  for(const [i,x,y,t] of falls){
   const r=12*(1-t)
   c.drawImage(sprites[i],x-r,y-r,r*2,r*2)
  }
  a.forEach((p,i)=>{if(p){
   c.save();c.translate(...p)
   if(!i&&z){dot(c,0,0,13,'#06161680');c.translate(0,-z*.46);c.scale(1+z*.012,1+z*.012)}
   if(m.matches)c.rotate(Math.PI/2);c.drawImage(sprites[i],-13.24,-12.4,26.48,26.48);c.restore()
  }})
  c.restore()
 }
 function point(e){let r=table.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
  return m.matches?[384-408*y,768*x-24]:[408*x-24,768*y-24]}
 return {draw,point,ready,sprites,ids,colors:colorsCue,setup(m,q){map=m||0;cue=q}}
})()
