/*! DAILYGAME2: the day's challenge in the Arcade's own games. The page plays with this file and writes down what the player did; the server plays the same file again and pays only
 * what it sees won. No page parts, no clock, no Math.random. The page's file and the server's must be the same one. */
(function(root,make){var a=make();if(typeof module==='object'&&module.exports)module.exports=a;root.WBW_DAILY_RUN=a})(typeof globalThis!=='undefined'?globalThis:self,function(){
'use strict';
function dice(a){return function(){a|=0;a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
// One phone's Math.sin may end in another last digit than the server's. These use only + - * / and the square root, which are the same everywhere.
var PI=Math.PI,TAU=2*PI;
function sin(x){x-=TAU*Math.floor(x/TAU+.5);if(x>PI/2)x=PI-x;else if(x<-PI/2)x=-PI-x;var q=x*x,t=x,s=x;for(var n=2;n<20;n+=2){t*=-q/(n*(n+1));s+=t}return s}
function atan(x){var a=x<0?-x:x,big=a>1;if(big)a=1/a;a=a/(1+Math.sqrt(1+a*a));a=a/(1+Math.sqrt(1+a*a));var q=a*a,t=a,s=a;for(var n=3;n<26;n+=2){t*=-q;s+=t/n}s*=4;if(big)s=PI/2-s;return x<0?-s:s}
function atan2(y,x){return x>0?atan(y/x):x<0?atan(y/x)+(y<0?-PI:PI):y>0?PI/2:y<0?-PI/2:0}
function exp(x){var y=x/64,t=1,s=1;for(var n=1;n<14;n++){t*=y/n;s+=t}for(n=0;n<6;n++)s*=s;return s}
var M={min:Math.min,max:Math.max,floor:Math.floor,ceil:Math.ceil,abs:Math.abs,sign:Math.sign,PI:PI,sin:sin,cos:function(x){return sin(x+PI/2)},atan2:atan2,exp:exp,hypot:function(a,b){return Math.sqrt(a*a+b*b)}};

// ---------- Snake: one step a tick. A turn is written as [the tick it came before, which way]
var WAY=[[1,0],[-1,0],[0,1],[0,-1]];
function snake(create,seed,goal){
 var r,log,n,ms,s=create(18,24,function(){return(r||(r=dice(seed)))()}),turn=s.setDir,step=s.step,reset=s.reset;
 s.setDir=function(x,y){var p=s.pendingDir;turn(x,y);if(s.pendingDir!==p&&!s.over)for(var i=0;i<4;i++)if(WAY[i][0]===x&&WAY[i][1]===y)log.push([n,i])};
 s.step=function(){if(s.over)return s;ms+=s.tickMs;step();n++;if(s.score>=goal){s.over=true;s.won=true}return s};
 s.reset=function(){r=dice(seed);log=[];n=0;ms=0;return reset()};
 s.goal=goal;s.took=function(){return Math.ceil(ms/1000)};s.log=function(){return log};
 return s.reset();
}
function snakeAgain(create,seed,goal,log){
 var s=snake(create,seed,goal),i=0,n=0;
 while(!s.over&&n<60000){for(;i<log.length&&log[i][0]===n;i++){var w=WAY[log[i][1]];if(!w)return null;s.setDir(w[0],w[1])}if(i<log.length&&log[i][0]<n)return null;s.step();n++}
 return s.won&&i===log.length?s.took():null;
}

// ---------- Cheek Bounce: 120 even steps a second. Written down: [step,0,left,right,x,lean] whenever the steering changed, [step,1,x,y] or [step,1] a shot, [step,2|3] a power, [step,4] a stop
var H=1/120;
function leap(create,seed,goal){
 var r,log,n,left,last,s=create(function(){return(r||(r=dice(seed)))()},M),step=s.step,fire=s.fire,use=s.deploy,reset=s.reset;
 function one(){
  var i=s.input,l=i.left?1:0,g=i.right?1:0,x=s.targetX==null?-1:Math.max(0,Math.min(360,Math.round(s.targetX))),t=s.tiltOn?Math.round(s.tilt*64):0,k=l+','+g+','+x+','+t;
  if(k!==last){last=k;log.push([n,0,l,g,x,t])}
  s.targetX=x<0?null:x;if(s.tiltOn)s.tilt=t/64;
  step(H);n++;if(s.score>=goal){s.over=true;s.won=true}
 }
 s.step=function(dt){left+=Math.min(dt,.12);while(left>=H&&!s.over){left-=H;one()}return s};
 // the game's own rapid fire calls s.fire() from inside a step: that one is not the player's
 var inside=false,run=one;one=function(){inside=true;run();inside=false};
 s.fire=function(x,y){if(inside)return fire();var a=Number.isFinite(x)?[n,1,Math.round(x),Math.round(y)]:[n,1],ok=fire(a[2],a[3]);if(ok)log.push(a);return ok};
 s.deploy=function(k){var ok=use(k);if(ok)log.push([n,k==='rapid'?2:3]);return ok};
 s.reset=function(){r=dice(seed);log=[];n=0;left=0;last='0,0,-1,0';return reset()};
 // the game stops Glute dead when tilt is paused
 s.halt=function(){s.player.vx=0;if(!s.over)log.push([n,4])};s.tick=function(){if(!s.over)one()};
 s.goal=goal;s.took=function(){return Math.ceil(n*H)};s.log=function(){return log};
 return s.reset();
}
function leapAgain(create,seed,goal,log){
 var s=leap(create,seed,goal),i=0,n=0;s.tiltOn=true;
 while(!s.over&&n<216000){
  for(;i<log.length&&log[i][0]===n;i++){var a=log[i];
   if(a[1]===0){if(!(a[4]>=-1&&a[4]<=400&&a[5]>=-64&&a[5]<=64))return null;s.input.left=!!a[2];s.input.right=!!a[3];s.targetX=a[4]<0?null:a[4];s.tilt=a[5]/64}
   else if(a[1]===1){if(!s.fire(a[2],a[3]))return null}else if(a[1]===4)s.halt();else if(!s.deploy(a[1]===2?'rapid':'crown'))return null}
  if(i<log.length&&log[i][0]<n)return null;s.tick();n++}
 return s.won&&i===log.length?s.took():null;
}

// ---------- Camel Dash 2, chapter 1: 120 even steps a second. Written down: [step,0..5] a move, [step,6,x in thousandths] or [step,7] the thumb, [step,8,lane] the lane it let go in
var DASH=['left','right','jump','duck','sprint','shoot'];
function dash(create,seed){
 var g=create(seed,1,dice(seed^0x5bd1e995)()),step=g.step,act=g.action,steer=g.steer,n=0,log=[];
 g.won=false;
 g.step=function(){if(g.won||g.s.dead)return;step(H);n++;if(g.s.relic.taken&&!g.s.dead)g.won=true};
 g.action=function(a){var i=DASH.indexOf(a);if(i<0||g.s.dead)return;log.push([n,i]);act(a)};
 g.steer=function(v){if(g.s.dead)return;if(v===null){log.push([n,7]);steer(null);return}v=Math.max(-4000,Math.min(4000,Math.round(v*1000)));log.push([n,6,v]);steer(v/1000)};
 g.snap=function(l){log.push([n,8,l]);g.s.lane=l};
 g.took=function(){return Math.ceil(n*H)};g.log=function(){return log};
 return g;
}
function dashAgain(create,seed,log){
 var g=dash(create,seed),i=0,n=0;
 while(!g.won&&!g.s.dead&&g.s.d<g.s.finish&&n<72000){
  for(;i<log.length&&log[i][0]===n;i++){var a=log[i],k=a[1];
   if(k>=0&&k<6)g.action(DASH[k]);else if(k===7)g.steer(null);else if(k===6&&a[2]>=-4000&&a[2]<=4000)g.steer(a[2]/1000);else if(k===8&&(a[2]===0||a[2]===1||a[2]===-1))g.snap(a[2]);else return null}
  if(i<log.length&&log[i][0]<n)return null;g.step();n++}
 return g.won&&i===log.length?g.took():null;
}

// ---------- Duel of Generals: nine rivals with one General. log {v, pick, skip:[steps at which the entrance was skipped by hand], runs:[buttons, for how many steps, ...]}. The computer's side is played here, never taken from the page
var TEN=['biosis','bob','camel','conx','gin','gloop','glute','ick','lipstick','spice'];   // by the alphabet, as the page sorts them
function rivals(pick,order,n){
 var l=TEN.filter(function(k){return k!==pick}),r=order|0;
 for(var i=l.length-1;i>0;i--){r=(r+0x6D2B79F5)|0;var t=Math.imul(r^(r>>>15),1|r);t=(t+Math.imul(t^(t>>>7),61|t))^t;var j=((t^(t>>>14))>>>0)%(i+1),x=l[i];l[i]=l[j];l[j]=x}
 return l.slice(0,n);
}
function duelAgain(F,seed,order,n,steps,pick,log){
 var foe=rivals(pick,order,steps)[n-1],r=log&&log.runs,k=0,all=0;if(!foe||!Array.isArray(r)||!r.length||r.length%2||r.length>40000)return null;
 for(var i=0;i<r.length;i+=2){if(!Number.isInteger(r[i])||r[i]<0||r[i]>255||!Number.isInteger(r[i+1])||r[i+1]<1)return null;all+=r[i+1]}if(all>54000)return null;
 var skip=log.skip;if(!Array.isArray(skip)||skip.length>4)return null;
 var s=F.create(pick,foe,seed,true,null,4),level=-.25+.5*(n-1)/8;s.five=7;s.arena=(n-1)%4;F.breaks(s,1);
 for(i=0;i<r.length&&s.phase!=='over';i+=2)for(var c=r[i+1];c>0&&s.phase!=='over';c--){
  // the entrance skipped by hand: the page lets the computer do nothing in that one step
  var b=skip.indexOf(k)>=0&&r[i]===16&&s.phase==='intro'?0:F.cpu(s,1,level);F.step(s,r[i],b);k++;
 }
 return s.phase==='over'&&s.winner===0?Math.ceil(k/60):null;
}

// ---------- Gloop Invasion: ten waves in one run. log {v, log:[[step, order, ...], ...], tick}. The rules are cut from the game's page
function siegeAgain(rules,seed,goal,log){
 var l=log&&log.log,k=0,lost=0,s=rules.run(seed),h=s.hearts;if(!Array.isArray(l)||!l.length||l.length>6000)return null;
 for(var i=0;i<l.length;i++){
  var a=l[i];if(!Array.isArray(a)||a.length>7||!Number.isInteger(a[0])||a[0]<k||a[0]>108000||typeof a[1]!=='string'||!a.slice(2).every(function(x){return typeof x==='number'&&isFinite(x)}))return null;
  while(k<a[0]){if(!s.active||s.wave>=goal)return null;s.step(1/60);k++;if(s.hearts<h)lost+=h-s.hearts;h=s.hearts}
  if(!rules.act(s,a))return null;h=s.hearts;
 }
 while(s.active&&k<108000){s.step(1/60);k++;if(s.hearts<h)lost+=h-s.hearts;h=s.hearts}
 return s.wave>=goal&&s.hearts>0?lost:null;
}

// ---------- the boards: the player's moves are lawful, the computer's are the ones it plays by itself from this seed. The answer: how many moves of the player's
var BOARD={checkers:['b',400],chess:['w',500],connect4:['b',42]};
function think(kind,api,st,lvl,seed){var r=api.botMove(st,{tier:lvl,seed:(seed+st.moves.length*7919)|0,ms:kind==='connect4'?1e9:0});return r&&(r.uci||r.move)}
function board(kind,api,seed,lvl,moves){
 var me=BOARD[kind][0],s=api.create(),n=0;if(!Array.isArray(moves)||!moves.length||moves.length>BOARD[kind][1])return null;
 for(var i=0;i<moves.length;i++){
  if(typeof moves[i]!=='string'||api.status(s).over)return null;
  if(api.turn(s)===me){if(!api.isLegal(s,moves[i]))return null;n++}else if(think(kind,api,s,lvl,seed)!==moves[i])return null;
  s=api.apply(s,moves[i]);
 }
 var e=api.status(s);return e.over&&e.winner===me?n:null;
}
return{v:1,dice:dice,M:M,snake:snake,snakeAgain:snakeAgain,leap:leap,leapAgain:leapAgain,dash:dash,dashAgain:dashAgain,siegeAgain:siegeAgain,rivals:rivals,duelAgain:duelAgain,board:board,think:think,side:function(k){return BOARD[k][0]}};
});
