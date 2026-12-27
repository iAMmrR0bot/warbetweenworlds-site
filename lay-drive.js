/* TEST ONLY: drives the Words game on the real page. ?v=old|new & run=perf|sheet|play */
(async()=>{const Q=window.__Q,sleep=ms=>new Promise(r=>setTimeout(r,ms)),UI=document.currentScript?.dataset.new;const NEW=document.querySelector('script[src="lay-drive.js"]').dataset.new;
const out=document.createElement('pre');out.id='lay-out';out.style.cssText='position:fixed;left:0;bottom:0;z-index:2147483600;margin:0;background:#000;color:#8f8;font:11px/1.3 monospace;max-width:480px;white-space:pre-wrap';const say=t=>{out.textContent+=t+'\n'};
window.WBW_WORDS_CFG.ui=Q.get('v')==='old'?'words-ui.700e9b673720.js':NEW;
for(let i=0;i<200&&typeof setAccountScope!=='function';i++)await sleep(100);await sleep(2500);
const uid='0b6c1f7e-1111-4222-8333-444455556666',email='tester@example.test',ok=v=>Promise.resolve(v);
window.WBW_SB=Object.assign({},window.WBW_SB||{},{url:'https://none.test',anonKey:'a',session:()=>({access_token:'t',expires_at:9e9,user:{id:uid,email}}),getUser:()=>({id:uid,email}),select:q=>q.startsWith('profiles?')?ok([{id:uid,username:'Tester',display_name:'Tester',default_general:'Don Meatball'}]):ok([]),rpc:n=>ok(n==='arcade_list'?{games:[],team_games:[],seeking:[]}:null),update:()=>ok(null),refresh:()=>ok(null),onAuthChange:()=>()=>{}});
setAccountScope(accountIdOf(email));PROFILE.login='Tester';PROFILE.displayName='Tester';PROFILE.generalIdx=0;PROFILE.generalPicked=true;saveProfile();
document.getElementById('auth-gate')?.classList.add('hidden');const fi=document.getElementById('fd1-intro');if(fi)fi.style.display='none';for(const o of document.querySelectorAll('.overlay'))o.classList.add('hidden');
const S={id:'g1',my_seat:0,status:'active',to_move:1,move_no:2,names:['Tester','Bobthefish'],hand:{rack:['A','E','R','S','T','O','N']},pub:{board:'.'.repeat(169),scores:[12,9],bag_count:60,rack_counts:[7,7],last:null},result:null};
const put=(cells,l,score,seat,word)=>{const b=S.pub.board.split('');cells.forEach((c,k)=>b[c]=l[k]);S.pub.board=b.join('');S.pub.scores=S.pub.scores.slice();S.pub.scores[seat]+=score;S.move_no++;S.to_move=1-seat;S.pub.last={seat,cells,score,words:[(word||l).toUpperCase()]}};
put([82,83,84,85,86],'CROWN',24,0);S.pub.scores=[96,71];const v=()=>JSON.parse(JSON.stringify(S));
window.WBW_WORDS_NET={available:()=>true,list:async()=>({pairs:[],games:[],seeking:false}),view:async()=>v(),soldiers:async()=>[],move:async()=>v(),resign:async()=>v()};
let host=document.getElementById('arcade-mount');try{WBW_ARCADE_ALERTS.home();await sleep(700);if(window.WBW_ARCADE_ENSURE)await WBW_ARCADE_ENSURE();host=document.querySelector('.ah-ov.ah-arc #arcade-mount')||host}catch(e){say('home '+e)}
await WBW_WORDS_OPEN(host,'g1');await sleep(1500);document.body.append(out);const root=host.__wgw.el,api=host.__wgw;window.__api=api;window.__S=S;window.__put=put;
const ring=()=>window.__ws.onmessage({data:JSON.stringify({topic:'realtime:words:g1',event:'broadcast',payload:{event:'ring',payload:null}})});window.__ring=ring;
const hud=()=>[...root.querySelectorAll('.wgw-side b')].map(x=>x.textContent).join('-');
say('view '+api.view()+' move '+api.state().moveNo+' '+Q.get('v'));
/* the words: seven letters down through the O of CROWN, then more */
const run=Q.get('run');
if(run==='perf'){
 const burn=+(Q.get('burn')||0);let on=true;const fr=[];let last=0;const tick=t=>{if(last)fr.push([t,t-last]);last=t;if(burn){const e=performance.now()+burn;while(performance.now()<e);}if(on)requestAnimationFrame(tick)};requestAnimationFrame(tick);
 const words=[[[45,58,71,97,110,123,136],'BETRAYS',74],[[122,124,125,126],'ANDY',18],[[46,47,48,49],'RICK',22],[[135,137,138,139,140],'OKING',16],[[0,1,2,3,4,5,6],'QUIZZES',90],[[13,26,39,52],'UEST',12]];const res=[];
 for(const [c,l,sc] of words){S.to_move=1;await sleep(500);const t0=performance.now();put(c,l,sc,1);ring();await sleep(2600);const w=fr.filter(x=>x[0]>=t0&&x[0]<t0+2400).map(x=>x[1]);res.push(...w);S.to_move=0}
 on=false;res.sort((a,b)=>a-b);const q=p=>res[Math.floor(res.length*p)].toFixed(1);say('PERF frames '+res.length+' median '+q(.5)+' p95 '+q(.95)+' p99 '+q(.99)+' worst '+res[res.length-1].toFixed(1)+' over25ms '+res.filter(x=>x>25).length+' burn '+burn+' hud '+hud()+' errors '+JSON.stringify(window.__errs));document.title='done';
}
if(run==='play'){window.__say=say;say('errors '+JSON.stringify(window.__errs));const b=document.createElement('button');b.textContent='RIVAL PLAYS';b.style.cssText='position:fixed;right:0;bottom:0;z-index:2147483601';let k=0;const words=[[[45,58,71,97,110],'THRAT',34],[[122,124,125],'AND',18],[[46,47,48,49],'RICK',22]];b.onclick=()=>{const w=words[k++];S.to_move=1;put(...w,1,k===1?'THROAT':'');ring()};document.body.append(b)}
if(run==='sheet'){
 /* one word, drawn at many moments, each a still copy of the real screen */
 const Z=+(Q.get('z')||1.6),from=+(Q.get('from')||0),per=+(Q.get('per')||3),step=+(Q.get('step')||40);
 const q=[],rt=window.setTimeout;let now=0;const live=[];const A=Element.prototype.animate;Element.prototype.animate=function(k,o){const a=A.call(this,k,o);if(root.contains(this)){a.pause();a.__s=now;live.push(a)}return a};
 window.setTimeout=function(f,t,...r){if(t>200&&t<5000&&/layDown|layOff/.test(String(f))){q.push({f,t:now+t});return 1e9+q.length}return rt(f,t,...r)};
 const [c,l,sc]=[[45,58,71,97,110],'THRAT',34];put(c,l,sc,1,'THROAT');ring();await new Promise(r=>rt(r,120));
 const shots=[];const shoot=()=>{const a=root.cloneNode(true);const src=[...root.querySelectorAll('*')],dst=[...a.querySelectorAll('*')];src.forEach((e,i)=>{if(!e.getAnimations||!e.getAnimations().length)return;const s=getComputedStyle(e);for(const p of ['transform','opacity','color','visibility'])dst[i].style.setProperty(p,s[p],'important')});return a};
 const N=from+per;for(let i=0;i<N;i++){now=i*step;q.filter(x=>!x.d&&x.t<=now).sort((a,b)=>a.t-b.t).forEach(x=>{x.d=1;x.f()});live.forEach(a=>{try{if(a.playState!=='idle')a.currentTime=now-a.__s}catch(e){}});if(i>=from)shots.push([now,shoot()])}
 const W=root.getBoundingClientRect();const sh=document.createElement('div');sh.style.cssText='position:fixed;inset:0;z-index:2147483640;background:#05070f;overflow:hidden';const wrapH=+(Q.get('h')||610);
 shots.forEach(([t,a],i)=>{const b=document.createElement('div');b.style.cssText='position:absolute;overflow:hidden;width:'+W.width*Z+'px;height:'+wrapH*Z+'px;left:'+i*W.width*Z+'px;top:0';a.style.cssText+=';width:'+W.width+'px!important;height:'+W.height+'px!important;max-width:none!important;zoom:'+Z+';margin:0;flex:none';const m=document.createElement('div');m.id='arcade-mount';m.append(a);b.append(m);sh.append(b)});
 const st=document.createElement('style');st.textContent='.wgw-rt{width:44px!important;height:48px!important;font-size:23px!important}.wgw-rslot{width:44px!important;height:48px!important}';document.head.append(st);
 document.body.append(sh);if(window.frameElement){frameElement.style.width='1920px';frameElement.style.height='992px'}out.remove();window.__info=[W.width,W.height,shots.map(x=>x[0])];document.title='sheet ready '+W.width+'x'+W.height;
}
})();
