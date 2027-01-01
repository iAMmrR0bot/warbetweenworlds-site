'use strict'
const Pool=(()=>{
 const W=360,H=720,R=16,D=32,holes=[[0,0],[360,0],[0,360],[360,360],[0,720],[360,720]]
 // Accelerations are in table units per simulation tick squared.
 const maps=[
  {title:'The Rusty Lung',note:'Classic indoor felt · No wind',posts:[],ax:0,ay:0},
  {title:'Gale Pier',note:'Crosswind → · Stronger in the air',posts:[],ax:.0016,ay:0},
  {title:'Fort Tilt',note:'Downhill ↙ · Brass bumpers',posts:[[94,291,26],[266,429,26]],ax:-.00125,ay:.00185}
 ]
 function rack(map=0){
   const a=[[180,531]],ids=[1,9,2,3,8,10,11,4,12,5,6,13,7,14,15]
   let j=0
   for(let i=0;i<5;i++)for(let k=0;k<=i;k++)a[ids[j++]]=[180+(2*k-i)*16.08,205-i*27.85]
   return {map,radius:R,balls:a,side:0,solid:-1,n:0,winner:-1,hand:false,msg:'Break the rack'}
 }
 const legal=(a,x,y,map=maps[0],R=16)=>!map.posts.some(([u,v,r])=>(x-u)**2+(y-v)**2<(r+R+.1)**2)&&x>=R&&x<=W-R&&y>=R&&y<=H-R&&!holes.some(([u,v])=>(u-x)**2+(v-y)**2<(R+9)**2)&&!a.some((p,i)=>i&&p&&(p[0]-x)**2+(p[1]-y)**2<(R===12?580:(2*R+.08)**2))
 function spot(a,y,map=maps[0],R=16){
   for(let j=0;j<20;j++)for(let k=0;k<=12;k++){
     const v=y+Math.ceil(j/2)*(j%2?2*R+2:-2*R-2),u=180+Math.ceil(k/2)*(k%2?2*R+2:-2*R-2)
     if(legal(a,u,v,map,R)&&(!a[0]||(u-a[0][0])**2+(v-a[0][1])**2>=(R===12?580:(2*R+.08)**2)))return [u,v]
   }
   throw Error('Table full')
 }
 const group=i=>i===8?2:i<8?0:1
 function target(s){
   if(s.solid===-1)return -1
   const g=+(s.solid!==s.side)
   return s.balls.some((p,i)=>p&&i&&group(i)===g)?g:2
 }
 function fire(s,q){
   if(s.winner!==-1||!q.every(Number.isInteger)||q[1]<1||q[1]>1000)throw Error('Invalid shot')
   const R=s.radius||12,D=2*R,map=maps[s.map||0],a=s.balls.map(p=>p&&p.slice()),v=Array.from({length:16},()=>[0,0]),before=target(s)
   if(s.hand){
     if(!legal(a,q[2],q[3],map,R))throw Error('Move the cue ball clear of the other balls')
     a[0]=[q[2],q[3]]
   }
   const sx=q[4]??0,sy=q[5]??0,jump=q[6]??0
   if(![4,7].includes(q.length)||sx*sx+sy*sy>10000||jump<0||jump>100)throw Error('Invalid shot')
   let english=sx*.00165,z=0,flight=jumpTicks(q[1],jump)
   const angle=q[0]/100000,force=q[1]*.0084*(R===16&&!s.n?1.34:1)
   v[0]=[Math.cos(angle)*force,Math.sin(angle)*force]
   // Roll velocity = radius times horizontal spin, in cloth coordinates.
   // A solid sphere loses 2/7 of the relative slip before rolling.
   let rollX=v[0][0]*sy*.0125,rollY=v[0][1]*sy*.0125
   const rails=new Set()
   let tick=0,first=0,rail=false,quiet=false
   const drop=[],events=[]
   function step(){
     tick++;quiet=true
     z=flight?height(tick,flight):0
     if(tick===flight&&a[0])events.push([0,3,1,a[0][0]])
     if(!z)english*=.997
     for(let sub=0;sub<2;sub++){
     for(let i=0;i<16;i++){
       const p=a[i],b=v[i]
       if(!p||!(b[0]||b[1]))continue
       quiet=false
       if(!sub){b[0]+=map.ax*(i===0&&z>0&&map===maps[1]?9:1);b[1]+=map.ay}
       p[0]+=b[0]*.5;p[1]+=b[1]*.5
       if(holes.some(([x,y])=>(p[0]-x)**2+(p[1]-y)**2<(R===16?620:433))){
         drop.push(i);a[i]=null;events.push([i,1,Math.hypot(...b),p[0],p[1]]);continue
       }
       for(const [u,w,r] of map.posts){
         const dx=p[0]-u,dy=p[1]-w,d=Math.sqrt(dx*dx+dy*dy)
         if(d>=r+R||!d)continue
         const nx=dx/d,ny=dy/d,imp=b[0]*nx+b[1]*ny
         p[0]=u+nx*(r+R);p[1]=w+ny*(r+R)
         if(imp<0){b[0]-=1.86*imp*nx;b[1]-=1.86*imp*ny;events.push([i,2,-imp,p[0]])}
       }
       for(let k=0;k<2;k++){
         const max=(k?720:360)-R
         if(p[k]<R||p[k]>max){
           if(!i){
             b[1-k]+=english*b[k]*(k?-1:1);english*=.48;if(k)rollY*=.35;else rollX*=.35;flight=z=0
           }
           if(Math.abs(b[k])>.45)events.push([i,2,Math.abs(b[k]),p[0]])
           p[k]=p[k]<R?D-p[k]:2*max-p[k];b[k]*=-.86;b[1-k]*=.975
           if(first){rail=true;if(!s.n&&i)rails.add(i)}
         }
       }
     }
     for(let i=0;i<16;i++)if(a[i])for(let j=i+1;j<16;j++)if(a[j]){
       let dx=a[j][0]-a[i][0],dy=a[j][1]-a[i][1],d=dx*dx+dy*dy
       if(d+(!i?z*z:0)>=D*D||d<.000001)continue
       d=Math.sqrt(d);dx/=d;dy/=d
       const move=(D-d)*.5
       const impulse=((v[i][0]-v[j][0])*dx+(v[i][1]-v[j][1])*dy)*.985
       a[i][0]-=dx*move;a[i][1]-=dy*move;a[j][0]+=dx*move;a[j][1]+=dy*move
       if(impulse<=0)continue
       if(i===0&&!first){
         first=j;flight=z=0

       }
       v[i][0]-=dx*impulse;v[i][1]-=dy*impulse;v[j][0]+=dx*impulse;v[j][1]+=dy*impulse
       if(impulse>.4)events.push([j,0,impulse,a[i][0]])
     }
     }
     for(let i=0;i<16;i++)if(a[i]){
       const b=v[i]
       let sliding=false
       if(!i&&!z){
         // Sliding friction continues through impact. A cut leaves the
         // tangent first, then curves as the remaining spin takes hold.
         const x=rollX-b[0],y=rollY-b[1],slip=Math.sqrt(x*x+y*y)
         if(slip>0){
           sliding=slip>.133
           const f=Math.min(2/7,.038/slip)
           b[0]+=x*f;b[1]+=y*f
           rollX-=2.5*x*f;rollY-=2.5*y*f
         }
       }
       if(sliding||(!i&&z))continue
       const speed=Math.sqrt(b[0]*b[0]+b[1]*b[1])
       a[i][0]=Math.max(R,Math.min(W-R,a[i][0]));a[i][1]=Math.max(R,Math.min(H-R,a[i][1]))
       if(speed<=.0105){b[0]=0;b[1]=0;if(!i&&rollX*rollX+rollY*rollY<.0002)rollX=rollY=0}
       else {const drag=1-(speed<.2?.0105:.0068)/speed;b[0]*=drag;b[1]*=drag;if(!i){rollX*=drag;rollY*=drag}}
     }
     return quiet||tick>=2100
   }
   function finish(){
     const out=drop.includes(8),scratch=drop.includes(0)
     const foul=scratch?'Scratch':!first?'Missed all balls':
       !s.n?(!drop.length&&rails.size<4?'Illegal break':''):
       (before<0?first===8:group(first)!==before)?'Wrong ball first':
       !rail&&!drop.length?'No rail after contact':''
     let winner=-1,solid=s.solid,side=s.side,keep=false
     if(out&&s.n>0)winner=before===2&&!foul?side:1-side
     if(out&&!s.n)a[8]=spot(a,197,map,R)
     if(!foul)for(const i of drop)if(i!==0&&i!==8){
       if(solid<0&&s.n)solid=i<8?side:1-side
       if(solid<0||(solid===side)===(i<8))keep=true
     }
     if(!a[0])a[0]=spot(a,540,map,R)
     const msg=winner>=0?(winner===side?'8-ball pocketed':foul||'Early 8-ball'):foul||(!s.n&&out?'8-ball re-spotted':keep?'Shoot again':'Turn over')
     if(winner===-1&&!keep)side=1-side
     return {...(s.radius?{radius:R}:{}),map:s.map||0,balls:a.map(p=>p&&p.map(t=>Math.round(t*1000)/1000)),n:s.n+1,side,solid,winner,hand:!!foul&&winner===-1,msg}
   }
   return {a,v,events,step,finish,get z(){return z}}
 }
 function resolve(s,q){const sim=fire(s,q);while(!sim.step()){}return sim.finish()}
 function bot(s,difficulty=1){
   const R=s.radius||12,D=2*R,map=maps[s.map||0],a=s.balls,g=target(s),cue=a[0],options=[]
   function clear(from,to,omit){
     const dx=to[0]-from[0],dy=to[1]-from[1],d=dx*dx+dy*dy
     return !a.some((p,j)=>{
       if(j===0||!p||j===omit)return false
       const t=Math.min(1,Math.max(0,((p[0]-from[0])*dx+(p[1]-from[1])*dy)/d))
       return (p[0]-from[0]-t*dx)**2+(p[1]-from[1]-t*dy)**2<D*D-1
     })
   }
   if(!s.n)return [-156000,980,...cue.map(Math.round)]
   a.forEach((p,i)=>{
     if(!p||!i||(g===-1?i===8:group(i)!==g))return
     const dir=(u,v)=>Math.atan2(v-cue[1],u-cue[0])
     options.push([clear(cue,p,i)?1200:2000,dir(...p),630])
     for(const [u,v] of holes){
       const d=Math.hypot(u-p[0],v-p[1]),nx=(u-p[0])/d,ny=(v-p[1])/d
       const aim=[p[0]-D*nx,p[1]-D*ny],h=Math.hypot(aim[0]-cue[0],aim[1]-cue[1])
       const cut=((aim[0]-cue[0])*nx+(aim[1]-cue[1])*ny)/h
       if(cut<.35||aim[0]<R||aim[0]>W-R||aim[1]<R||aim[1]>H-R||!clear(cue,aim,i)||!clear(p,[u,v],i))continue
       options.push([d+h+200*(1-cut),dir(...aim),Math.min(940,330+Math.sqrt((h+d/cut)*.0136)/.0084)])
     }
   })
   options.sort((a,b)=>a[0]-b[0])
   const [,angle,power]=options[0]
   const c=cue.map(Math.round)
   return [Math.round((angle+(Math.random()-.5)*[.14,.035,.008][difficulty])*1e5),Math.round(power),...(s.hand&&!legal(a,...c,map,R)?spot(a,540,map,R):c)]
 }
 function jumpTicks(p,j){return Math.round(p*j*.0005)}
 function height(t,f){return Math.max(0,.064*t*(f-t))}
 // Straight-line preview, classic felt only. No collision simulation in the input path.
 function travel(speed,tip,distance=Infinity){
   let roll=speed*tip*.0125,range=0
   for(let k=0;k<2100&&speed>0;k++){
     range+=speed
     if(range>=distance)return roll/speed
     const sliding=Math.abs(roll-speed)>.133
     const change=Math.max(-.038,Math.min(.038,(roll-speed)*2/7))
     speed+=change;roll-=2.5*change
     if(sliding)continue
     if(speed<=.0105)break
     const drag=1-(speed<.2?.0105:.0068)/speed
     speed*=drag;roll*=drag
   }
   return distance===Infinity?range:0
 }
 const reach=(speed,tip)=>travel(speed,tip)
 const impactRoll=(speed,tip,distance)=>travel(speed,tip,distance)
 return {maps,reach,impactRoll,jumpTicks,height,rack,fire,resolve,target,group,legal,bot,holes}
})()
if(typeof module!=='undefined')module.exports=Pool
