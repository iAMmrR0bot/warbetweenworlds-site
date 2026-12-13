/* TEST-ONLY screenshot harness for BOTTAG1. Never ships. Starts a local quick war (you + 3 bots) on Colossal Crusade and opens the Table. */
(function(){
  if(!/[?&]shot=1/.test(location.search))return;
  var sleep=function(t){return new Promise(function(r){setTimeout(r,t)})};
  window.addEventListener('load',function(){(async function(){
    try{
      await sleep(2500);
      document.querySelectorAll('.overlay,#auth-gate').forEach(function(e){e.classList.add('hidden')});
      setMode('quick'); renderSelect(); CLAIMS.push({ci:0,name:'GinTommy'});
      try{confirmSelect()}catch(e){}
      await sleep(1500);
      var card=MAP_CARDS.find(function(c){return c.id==='crusade'})||MAP_CARDS[0]; SEL_MAP_CARD=card.id; await ensureMapForCard(card);
      var preset=PRESETS[card.preset]?card.preset:'classic'; try{markPreset(preset)}catch(e){}; fillSettingsForm(PRESETS[preset].s);
      startGame(); await sleep(3500);
      document.querySelectorAll('.overlay,#auth-gate,#turn-card').forEach(function(e){e.classList.add('hidden')});
      ptSetOpen(true,true); renderPlayerTable(); await sleep(600);
      document.title='READY '+(S&&S.players.length);
    }catch(e){document.title='ERR '+e.message}
  })()});
})();
