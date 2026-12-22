/* TEST ONLY: mocked data, no real account, no writes leave the page */
(function(){var q=new URLSearchParams(location.search),s=q.get('s');if(!s)return;
if(s==='signin'){window.addEventListener('load',function(){setTimeout(function(){var b=document.querySelector('#fd1-intro button');if(b)b.click();
 if(q.get('tab')==='create')setTimeout(function(){var t=document.querySelectorAll('.wbwa-tab')[1];if(t)t.click()},900)},1500)});return}
var ME='aaaaaaaa-0000-4000-8000-000000000001',MAIL='commander@example.test',ERR=[];
window.addEventListener('error',function(e){ERR.push(String(e.message).slice(0,140))});
function P(n){return{id:'bbbbbbbb-0000-4000-8000-00000000000'+n,username:'Player'+n,display_name:'Player'+n}}
var T=function(n,seats,title){return{id:'cccccccc-0000-4000-8000-00000000000'+n,status:'lobby',visibility:'public',clock:n%2?'daily':'live',n:4,title:title,my_seat:null,host:P(n),seats:seats}};
var open=[{seat:0,kind:'human',person:P(1)},{seat:1,kind:'open',person:null},{seat:2,kind:'open',person:null}];
var bad=T(2,null,'No seat info');delete bad.seats;
var DATA={belt_open_list:[T(1,open,null),bad,T(3,[null].concat(open),'Table with one blank seat')],
wbw_war_preview:{game_id:'dddddddd-0000-4000-8000-000000000001',name:'Test war',map_id:'classic',turn_hours:24,settings:{fog:'medium'},seats:[{state:'taken',is_host:true,username:'Player1',general_id:q.get('taken')||'Glute Nunray'},{state:'open'},{state:'open'},{state:'open'}]}};
var ses={user:{id:ME,email:MAIL},access_token:'t'},calls=[];
function mock(){var b=window.WBW_SB;b.session=function(){return ses};b.getUser=function(){return ses.user};
 b.rpc=function(n,a){calls.push(n+' '+JSON.stringify(a||{}));return DATA[n]?Promise.resolve(JSON.parse(JSON.stringify(DATA[n]))):new Promise(function(){})};
 ['select','insert','update','remove','upsert'].forEach(function(k){if(b[k])b[k]=function(){return new Promise(function(){})}})}
function report(){var d=document.createElement('pre');d.id='qf-out';d.style.cssText='position:absolute;left:-9999px';d.textContent='QF calls: '+calls.filter(function(c){return/belt_open|preview|join_public|claim/.test(c)}).join(' ; ')+' | errors: '+ERR.join(' ; ');document.body.appendChild(d)}
window.addEventListener('load',function(){setTimeout(function(){mock();
 document.documentElement.classList.remove('fd1-on');var i=document.getElementById('fd1-intro');if(i)i.remove();var g=document.getElementById('auth-gate');g.classList.add('hidden');g.innerHTML='';
 try{ACCOUNT_ID=MAIL}catch(e){ERR.push('acct '+e)}
 if(s==='join'){if(q.get('saved'))try{localStorage.setItem('x','y')}catch(e){}window.WBW_ONLINE.previewWar(DATA.wbw_war_preview.game_id);
  setTimeout(function(){var j=document.querySelector('.war-preview .wp-action');if(q.get('tap')&&j)j.click();if(q.get('pick'))setTimeout(function(){var g=document.querySelector('.war-preview select');ERR.push('INFO msg before pick: '+/Pick your General first\./.test(document.querySelector('.war-preview').textContent));g.selectedIndex=2;g.dispatchEvent(new Event('change',{bubbles:true}));ERR.push('INFO picked '+g.value+' msg after pick: '+/Pick your General first\./.test(document.querySelector('.war-preview').textContent));j.click();j.click()},300);setTimeout(report,900)},1500)}
 else{showScreen('screen-home');
  var clr=function(){document.querySelectorAll('dialog[open],.ah-ov').forEach(function(d){try{d.close&&d.close()}catch(e){}d.remove()})};
  var hit=function(re){clr();var b=[].slice.call(document.querySelectorAll('#wh-pane button,nav button,#screen-home button')).filter(function(b){return b.getClientRects().length&&re.test(b.textContent.trim())})[0];if(b)b.click();else ERR.push('no '+re)};
  setTimeout(function(){hit(/^Play$/)},3500);setTimeout(function(){hit(/^War ?Colossal/)},4500);setTimeout(function(){hit(/^The Belt/)},5500);setTimeout(function(){clr();report()},7500)}
},2500)});
})();
