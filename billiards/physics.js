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
   return {cloth:2,house:1,map,radius:R,balls:a,side:0,solid:-1,n:0,winner:-1,hand:false,msg:'Break the rack'}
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
 // Match the line painted on the felt. Ball centers on the line are playable.
 const line=531
 const kitchen=s=>!!s.hand
 const canPlace=(s,x,y)=>(!kitchen(s)||y>line)&&legal(s.balls,x,y,maps[s.map||0],s.radius||12)
 function placement(s){
   const [x,y]=s.balls[0].map(Math.round)
   if(canPlace(s,x,y))return [x,y]
   let best=Infinity,point
   for(let b=kitchen(s)?line+1:12;b<=708;b+=4)for(let a=12;a<=348;a+=4){
    const d=(x-a)**2+(y-b)**2
    if(d<best&&canPlace(s,a,b)){best=d;point=[a,b]}
   }
   return point
 }
 const mustCall=s=>s.house===1&&s.n>0&&s.winner===-1&&target(s)===2
 // Side spin transfers a small tangential impulse. Cap by contact friction
 // and the remaining slip so a grazing hit cannot launch the object ball.
 function throwSpeed(english,normal,speed){
   return Math.sign(english)*Math.min(.042*normal,Math.abs(english)*speed/4)
 }
 function fire(s,q,playback=false){
   if(s.winner!==-1||!q.every(Number.isInteger)||q[1]<1||q[1]>1000)throw Error('Invalid shot')
   const R=s.radius||12,D=2*R,map=maps[s.map||0],a=s.balls.map(p=>p&&p.slice()),v=Array.from({length:16},()=>[0,0]),before=target(s)
   // Archived shots taken under older placement rules can still be watched.
   const restricted=kitchen(s)&&(!playback||s.house===1&&s.msg==='Scratch')
   if(restricted&&(q[3]<=line||q[0]>=0||q[0]<=-314160))throw Error('Place behind the line and shoot forward')
   if(s.hand){
     if(!legal(a,q[2],q[3],map,R))throw Error('Move the cue ball clear of the other balls')
     a[0]=[q[2],q[3]]
   }
   const sx=q[4]??0,sy=q[5]??0,jump=q[6]??0
   if(mustCall(s)?q.length!==8||q[7]<0||q[7]>5:![4,7].includes(q.length))throw Error('Call a pocket for the 8')
   if(sx*sx+sy*sy>10000||jump<0||jump>100)throw Error('Invalid shot')
   const fresh=s.cloth===2
   let english=sx*.00165,z=0,flight=jumpTicks(q[1],jump,fresh)
   const angle=q[0]/100000,force=launch(q[1],jump,fresh,R===16&&!s.n)
   v[0]=[Math.cos(angle)*force,Math.sin(angle)*force]
   // Roll velocity = radius times horizontal spin, in cloth coordinates.
   // A solid sphere loses 2/7 of the relative slip before rolling.
   let rollX=v[0][0]*sy*.0125,rollY=v[0][1]*sy*.0125
   const rails=new Set()
   let eightPocket=-1,crossed=false,blocked=false,tick=0,first=0,rail=false,quiet=false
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
         if(i===8)eightPocket=holes.findIndex(([x,y])=>(p[0]-x)**2+(p[1]-y)**2<(R===16?620:433))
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
     if(restricted&&!first&&a[0]&&a[0][1]<line)crossed=true
     for(let i=0;i<16;i++)if(a[i])for(let j=i+1;j<16;j++)if(a[j]){
       let dx=a[j][0]-a[i][0],dy=a[j][1]-a[i][1],d=dx*dx+dy*dy
       if(d+(!i?z*z:0)>=D*D||d<.000001)continue
       d=Math.sqrt(d);dx/=d;dy/=d
       const move=(D-d)*.5
       const impulse=((v[i][0]-v[j][0])*dx+(v[i][1]-v[j][1])*dy)*.985
       a[i][0]-=dx*move;a[i][1]-=dy*move;a[j][0]+=dx*move;a[j][1]+=dy*move
       if(impulse<=0)continue
       if(i===0&&!first){
         if(s.house===1&&english){
           const w=throwSpeed(english,impulse,force)
           v[0][0]-=dy*w;v[0][1]+=dx*w
           v[j][0]+=dy*w;v[j][1]-=dx*w
           english-=2.5*w/force
         }
         first=j;flight=z=0;blocked=restricted&&!crossed&&s.balls[j][1]>line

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
       a[i][0]=Math.max(R,Math.min(W-R,a[i][0]));a[i][1]=Math.max(R,Math.min(H-R,a[i][1]))
       if(sliding||(!i&&z))continue
       const speed=Math.sqrt(b[0]*b[0]+b[1]*b[1])
       const loss=friction(speed,fresh)
       if(speed<=(fresh?loss:.0105)){b[0]=0;b[1]=0;if(!i&&rollX*rollX+rollY*rollY<.0002)rollX=rollY=0}
       else {const drag=1-loss/speed;b[0]*=drag;b[1]*=drag;if(!i){rollX*=drag;rollY*=drag}}
     }
     return quiet||tick>=2100
   }
   function finish(){
     const out=drop.includes(8),scratch=drop.includes(0)
     if(blocked)throw Error('Cross the line before hitting a ball inside')
     const foul=scratch?'Scratch':!first?'Missed all balls':
       !s.n?(!drop.length&&rails.size<4?'Illegal break':''):
       (before<0?first===8:group(first)!==before)?'Wrong ball first':
       out&&mustCall(s)&&eightPocket!==q[7]?'Wrong pocket for the 8':!rail&&!drop.length?'No rail after contact':''
     let winner=-1,solid=s.solid,side=s.side,keep=false
     if(out&&s.n>0)winner=before===2&&!foul?side:1-side
     if(out&&!s.n)a[8]=spot(a,197,map,R)
     if(s.house===1&&!foul&&solid<0){
       const low=drop.some(i=>i>0&&i<8),high=drop.some(i=>i>8)
       if(low!==high)solid=low?side:1-side
     }
     if(!foul)for(const i of drop)if(i!==0&&i!==8){
       if(s.house!==1&&solid<0&&s.n)solid=i<8?side:1-side
       if(solid<0||(solid===side)===(i<8))keep=true
     }
     if(!a[0])a[0]=spot(a,540,map,R)
     const msg=winner>=0?(winner===side?'8-ball pocketed':foul||'Early 8-ball'):foul||(!s.n&&out?'8-ball re-spotted':keep?'Shoot again':'Turn over')
     if(winner===-1&&!keep)side=1-side
     return {...(fresh?{cloth:2}:{}),...(s.house===1?{house:1}:{}),...(s.radius?{radius:R}:{}),map:s.map||0,balls:a.map(p=>p&&p.map(t=>Math.round(t*1000)/1000)),n:s.n+1,side,solid,winner,hand:!!foul&&winner===-1,msg}
   }
   return {a,v,events,step,finish,get first(){return first},get blocked(){return blocked},get z(){return z}}
 }
 function resolve(s,q,playback=false){const sim=fire(s,q,playback);while(!sim.step()){}return sim.finish()}
 // Check the actual path through first contact, including spin, jump, slope and rebounds.
 function opening(s,q){
   if(q[0]>=0||q[0]<=-314160||q[3]<=line)return -1
   const sim=fire(s,mustCall(s)&&q.length===4?[...q,0,0,0,0]:q)
   while(!sim.first&&sim.a[0]&&!sim.step()){}
   return sim.blocked?-1:sim.first
 }
 const missedBreak=s=>s.n===1&&s.hand&&s.msg==='Missed all balls'
 function bot(s,difficulty=1){
   // Decide the pocket from the intended line before the accuracy error or simulation.
   let pocket=0
   const q=plan(s,difficulty,index=>{pocket=index})
   q[0]=Math.round(Math.atan2(Math.sin(q[0]/1e5),Math.cos(q[0]/1e5))*1e5)
   return mustCall(s)?[...q,0,0,0,pocket]:q
 }
 function plan(s,difficulty,call){
   const R=s.radius||12,D=2*R,map=maps[s.map||0],a=s.balls,g=target(s),cue=s.hand?placement(s):a[0],options=[]
   function clear(from,to,omit){
     const dx=to[0]-from[0],dy=to[1]-from[1],d=dx*dx+dy*dy
     if(!d)return false
     for(const [x,y,r] of map.posts){
       const t=Math.max(0,Math.min(1,((x-from[0])*dx+(y-from[1])*dy)/d))
       if((x-from[0]-dx*t)**2+(y-from[1]-dy*t)**2<(R+r)**2)return false
     }
     return !a.some((p,j)=>{
       if(j===0||!p||j===omit)return false
       const t=Math.min(1,Math.max(0,((p[0]-from[0])*dx+(p[1]-from[1])*dy)/d))
       return (p[0]-from[0]-t*dx)**2+(p[1]-from[1]-t*dy)**2<D*D-1
     })
   }
   if(!s.n)return [-156000,980,...cue.map(Math.round)]
   // A total miss leaves the rack intact. Set up a clear line to the apex
   // with ball in hand. This is still shot two under ordinary turn rules.
   if(missedBreak(s)&&s.house===1&&s.radius===16&&a[1]){
     const [x,y]=a[1]
     for(const depth of [line+45,line+115,line+12]){
       const pos=[Math.round(x),depth]
       if(!canPlace(s,...pos)||!clear(pos,a[1],1)||Math.hypot(pos[0]-cue[0],pos[1]-cue[1])<40)continue
       const error=(Math.random()-.5)*[.08,.036,.012][difficulty]
       return [Math.round((-Math.PI/2+error)*1e5),980,...pos]
     }
   }
   a.forEach((p,i)=>{
     if(!p||!i||(kitchen(s)&&p[1]>line)||(g===-1?i===8:group(i)!==g))return
     const dir=(u,v)=>Math.atan2(v-cue[1],u-cue[0])
     const nearest=holes.map(([x,y])=>Math.hypot(x-p[0],y-p[1]))
     options.push([clear(cue,p,i)?1200:2000,dir(...p),630,nearest.indexOf(Math.min(...nearest))])
     for(const [index,[u,v]] of holes.entries()){
       const d=Math.hypot(u-p[0],v-p[1]),nx=(u-p[0])/d,ny=(v-p[1])/d
       const aim=[p[0]-D*nx,p[1]-D*ny]
       if(s.hand&&clear(p,[u,v],i)){
        const candidates=[]
        for(const back of [65,116,185,285,435,570]){
         candidates.push([Math.round(aim[0]-nx*back),Math.round(aim[1]-ny*back)])
        }
        if(kitchen(s))for(const x of [38,92,150,210,268,322])candidates.push([x,558])
        for(const pos of candidates){
         if(!canPlace(s,...pos)||!clear(pos,aim,i))continue
         const dx=aim[0]-pos[0],dy=aim[1]-pos[1],gap=Math.hypot(dx,dy)
         if(gap<36||kitchen(s)&&dy>=0)continue
         const cosine=(dx*nx+dy*ny)/gap
         if(cosine<.55)continue
         options.push([d+gap+320*(1-cosine),Math.atan2(dy,dx),Math.min(940,305+Math.sqrt((gap+d/cosine)*.0136)/.0084),index,pos])
        }
       }
       const h=Math.hypot(aim[0]-cue[0],aim[1]-cue[1])
       const cut=((aim[0]-cue[0])*nx+(aim[1]-cue[1])*ny)/h
       if(cut<.35||aim[0]<R||aim[0]>W-R||aim[1]<R||aim[1]>H-R||!clear(cue,aim,i)||!clear(p,[u,v],i))continue
       options.push([d+h+200*(1-cut),dir(...aim),Math.min(940,330+Math.sqrt((h+d/cut)*.0136)/.0084),index])
     }
   })
   options.sort((a,b)=>a[0]-b[0])
   if(g===2){
    const d=holes.map(([x,y])=>Math.hypot(x-a[8][0],y-a[8][1]))
    call(options[0]?.[3]??d.indexOf(Math.min(...d)))
   }
   if(kitchen(s)){
     const valid=i=>i>0&&(g<0?i!==8:group(i)===g)
     let safe=null
     function tryLine(angle,power,pos){
       const q=[Math.round(angle*1e5),Math.round(power),...pos],i=opening(s,q)
       if(i>=0&&!safe)safe=q
       return valid(i)?q:null
     }
     for(const [,angle,power,index,pos=cue] of options.slice(0,9)){
       const q=tryLine(angle+(Math.random()-.5)*[.14,.035,.008][difficulty],power,pos)
       if(q){call(index);return q}
     }
     // Try clear lanes from the head string, then kick off the far cushion.
     for(const pos of [cue,...[180,108,252,56,304,140,220,26,334].map(x=>[x,line+3])]){
       if(!canPlace(s,...pos))continue
       for(let i=1;i<16;i++)if(valid(i)&&a[i]){
         const [x,y]=a[i],dy=y<=line?y-pos[1]:2*R-y-pos[1]
         const aim=Math.atan2(dy,x-pos[0])
         for(const off of [0,.012,-.012,.025,-.025]){
          const q=tryLine(aim+off,y<=line?660:970,pos)
          if(q)return q
         }
       }
       if(!safe)tryLine(-Math.PI/2,620,pos)
     }
     if(safe)return safe
     for(let x=R;x<=360-R;x+=2)if(canPlace(s,x,line+1))return [-157080,600,x,line+1]
     // A completely trapped cue still gives up the turn on a miss.
     return [-157080,1,...cue]
   }
   const [,angle,power,,position=cue]=options[0]
   const c=position.map(Math.round)
   return [Math.round((angle+(Math.random()-.5)*[.14,.035,.008][difficulty])*1e5),Math.round(power),...(s.hand&&!legal(a,...c,map,R)?spot(a,540,map,R):c)]
 }
 // Keep the old shot model available for saved games and replays.
 function friction(speed,fresh){
   return fresh?.0046+.0022*Math.min(1,speed/1.6):speed<.2?.0105:.0068
 }
 function launch(p,j,fresh,opening){
   return p*.0084*(opening?1.34:1)*(fresh?1-.000032*j*j:1)
 }
 function jumpTicks(p,j,fresh=true){
   return fresh?Math.round(j*(44+.02*p)*Math.min(p,500)/50000):Math.round(p*j*.0005)
 }
 function height(t,f){return Math.max(0,.064*t*(f-t))}
 // Straight-line preview, classic felt only. No collision simulation in the input path.
 function travel(speed,tip,distance=Infinity,fresh=true){
   let roll=speed*tip*.0125,range=0
   for(let k=0;k<2100&&speed>0;k++){
     range+=speed
     if(range>=distance)return roll/speed
     const sliding=Math.abs(roll-speed)>.133
     const change=Math.max(-.038,Math.min(.038,(roll-speed)*2/7))
     speed+=change;roll-=2.5*change
     if(sliding)continue
     const loss=friction(speed,fresh)
     if(speed<=(fresh?loss:.0105))break
     const drag=1-loss/speed
     speed*=drag;roll*=drag
   }
   return distance===Infinity?range:0
 }
 const reach=(speed,tip,fresh)=>travel(speed,tip,Infinity,fresh)
 const impactRoll=(speed,tip,distance,fresh)=>travel(speed,tip,distance,fresh)
 return {launch,throwSpeed,missedBreak,mustCall,kitchen,line,canPlace,placement,opening,maps,reach,impactRoll,jumpTicks,height,rack,fire,resolve,target,group,legal,bot,holes}
})()
if(typeof module!=='undefined')module.exports=Pool
