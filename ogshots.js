/* TEST-ONLY screenshot harness for ONLINEGLOW1. Never ships.
   ?shot=friends : fakes a signed-in session with 4 fellow soldiers (2 online) and opens Messages > Fellow Soldiers.
   ?shot=table   : local quick war, 2 of the 3 rivals turned into humans; you + one rival shown online.
   &glow=1       : after-build harness forces the online set (the real data path is unit-tested separately). */
(function(){
  var q=location.search;if(!/[?&]shot=/.test(q))return;
  var MODEQ=(/[?&]shot=(\w+)/.exec(q)||[])[1],GLOW=/[?&]glow=1/.test(q);
  var ME='00000000-0000-4000-8000-000000000001';
  var SOL=['00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000a3','00000000-0000-4000-8000-0000000000a4'];
  var NAMES=['Camel Hand','Bob the Fish','Lord Lipstick','Mr Ick'];
  var ONLINE=[SOL[0],SOL[2]];
  var sleep=function(t){return new Promise(function(r){setTimeout(r,t)})};
  function J(o,s){return new Response(JSON.stringify(o),{status:s||200,headers:{'Content-Type':'application/json'}})}
  function cmdOf(nm){try{return COMMANDERS.find(function(c){return c.name===nm})}catch(e){return null}}
  function fsList(){return{soldiers:SOL.map(function(id,i){return{id:id,name:NAMES[i],username:''}}),incoming:[],outgoing:[],recent:[],invites:[]}}
  function profiles(){return SOL.map(function(id,i){var c=cmdOf(NAMES[i]);return{id:id,default_general:NAMES[i],default_color:c?c.color:'#c9a44a',xp:1200*(i+1)}})}
  function answer(path){
    if(/rpc\/fs_list/.test(path))return fsList();
    if(/rpc\/dm_inbox/.test(path))return{threads:[],groups:[]};
    if(/rpc\/presence_beat/.test(path))return ONLINE;
    if(/^profiles\?select=id,default_general/.test(path))return profiles();
    return [];
  }
  if(MODEQ==='friends'){
    var of=window.fetch.bind(window);
    window.fetch=function(u,o){var s=String(u&&u.url||u);var m=/supabase\.co\/rest\/v1\/(.*)$/.exec(s);if(m)return Promise.resolve(J(answer(m[1])));if(/supabase\.co/.test(s))return Promise.resolve(J({}));return of(u,o)};
  }
  window.addEventListener('load',function(){(async function(){
    try{
      await sleep(2500);
      document.querySelectorAll('.overlay,#auth-gate').forEach(function(e){e.classList.add('hidden')});
      if(MODEQ==='friends'){
        var SB=window.WBW_SB;
        SB.session=function(){return{access_token:'test-only',user:{id:ME}}};
        SB.getUser=function(){return{id:ME}};
        SB.rpc=function(n){return Promise.resolve(answer('rpc/'+n))};
        SB.select=function(p){return Promise.resolve(answer(p))};
        await WBW_FS100.probe(); await WBW_DM100.probe();
        WBW_DM100.open(null,true); await sleep(1200);
        if(GLOW&&window.WBW_OG){SOL.forEach(function(id){WBW_OG.want(id)});WBW_OG._set(ONLINE)}
        WBW_FH150.paint(); await sleep(300);
        var f=document.querySelector('[data-fh-fold]');if(f&&f.getAttribute('aria-expanded')!=='true'){f.click();try{f.blur()}catch(e){}}
        await sleep(900);
        if(GLOW&&window.WBW_OG)WBW_OG._set(ONLINE);
        WBW_FH150.paint(); await sleep(400);
        var sec=document.getElementById('fh150-friends');if(sec)sec.scrollIntoView({block:'start'});
        document.title='READY friends '+document.querySelectorAll('.fh150-av.og-on').length;
      }else{
        setMode('quick'); renderSelect(); CLAIMS.push({ci:6,name:'GinTommy'});
        try{confirmSelect()}catch(e){}
        await sleep(1500);
        var card=MAP_CARDS.find(function(c){return c.id==='crusade'})||MAP_CARDS[0]; SEL_MAP_CARD=card.id; await ensureMapForCard(card);
        var preset=PRESETS[card.preset]?card.preset:'classic'; try{markPreset(preset)}catch(e){}; fillSettingsForm(PRESETS[preset].s);
        startGame(); await sleep(3500);
        document.querySelectorAll('.overlay,#auth-gate,#turn-card').forEach(function(e){e.classList.add('hidden')});
        var hum=['JohnnyB','SpiceKid','IronMarsh'];
        S.players.forEach(function(p,i){if(i>=1&&i<=3){PLAYER_META[p.id].isBot=false;p.name=hum[i-1]}});
        var ids=S.players.map(function(p){return p.id}),glowSet={};glowSet[ids[1]]=1;glowSet[ids[2]]=1;
        if(GLOW)window.ogPidOn=function(pid){return!!glowSet[pid]};
        PT_STRIP_LAST=null; ptSetOpen(true,true); renderPlayerTable(); await sleep(600);
        document.title='READY table '+document.querySelectorAll('.pt-lt.og').length;
      }
    }catch(e){document.title='ERR '+e.message}
  })()});
})();
