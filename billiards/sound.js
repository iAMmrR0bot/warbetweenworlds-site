// Short original percussive samples. Render once, then schedule by physics tick.
const Sfx=(()=>{
 let ctx,main,bank=[],last=0,on=true
 try{on=localStorage.poolSound!=='off'}catch{}
 function unlock(){
  try{
   if(ctx){if(ctx.state==='suspended')ctx.resume();return}
   ctx=new AudioContext({latencyHint:'interactive'})
   main=ctx.createDynamicsCompressor();main.threshold.value=-13;main.ratio.value=6;main.attack.value=.002;main.connect(ctx.destination)
   // frequency, peak, decay in seconds, start. Felt and pockets have a deeper wooden resonance.
   const recipes=[
    [[1640,.62,.006,0],[3241,.32,.009,0],[847,.4,.012,0],[4390,.23,.005,.001]],
    [[168,.68,.051,0],[420,.25,.024,0],[726,.24,.019,.024],[113,.55,.063,.045],[251,.24,.035,.104]],
    [[209,.5,.027,0],[472,.32,.013,0],[934,.23,.007,0]],
    [[295,.4,.015,0],[592,.22,.017,0]],
    [[192,.54,.032,0],[626,.54,.021,0],[1317,.37,.01,0],[2923,.36,.006,0],[360,.2,.014,.003]]
   ]
   bank=recipes.map((tones,k)=>{
    const b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*(k===1?.39:.19)),ctx.sampleRate),d=b.getChannelData(0)
    for(let j=0;j<d.length;j++){
     const t=j/ctx.sampleRate
     let value=(Math.random()-.5)*.6*Math.exp(-t/.0032)
     for(const [f,a,h,start] of tones)if(t>=start)value+=Math.sin(6.283185*f*(t-start))*a*Math.exp(-(t-start)/h)
     d[j]=Math.tanh(value)*Math.min(1,t*9000)
     if(j>ctx.sampleRate*.038)d[j]+=.09*d[j-Math.floor(ctx.sampleRate*.038)]
    }
    return b
   })
  }catch{}
 }
 function hit(k,v,x,dt=0){
  if(!ctx||!on||!bank.length)return
  const at=ctx.currentTime+dt
  if(!k&&at-last<.004&&v<1.6)return
  if(!k)last=at
  const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
  src.buffer=bank[k];src.playbackRate.value=.94+Math.random()*.085+v*.009
  pan.pan.value=Math.max(-.65,Math.min(.65,(x-180)/300))
  gain.gain.value=(k===1?.54:k===4?.56:.39)*Math.min(1,.2+Math.sqrt(v/6))
  src.connect(gain).connect(pan).connect(main);src.start(at)
 }
 addEventListener('pointerdown',unlock,{passive:true})
 return {hit,get ctx(){return ctx},get on(){return on},toggle(){on=!on;try{localStorage.poolSound=on?'on':'off'}catch{}unlock();hit(0,3,180)}}
})()
