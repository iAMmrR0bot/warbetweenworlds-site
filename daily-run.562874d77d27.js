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
return{v:1,dice:dice,M:M,snake:snake,snakeAgain:snakeAgain,leap:leap,leapAgain:leapAgain,board:board,think:think,side:function(k){return BOARD[k][0]}};
});
