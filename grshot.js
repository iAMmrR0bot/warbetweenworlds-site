/* SHOTS ONLY. Never merge. ?grshot=hold: once a war is on screen, hold a general reaction on screen for the shot. */
(function(){var q=new URLSearchParams(location.search).get('grshot');if(!q)return;
var done=false;setInterval(function(){try{var g=window.WBW_GENREACT;var gs=document.getElementById('game-screen');
if(!g||!gs||gs.classList.contains('hidden'))return;
if(q==='hold'&&!done){g._gr.PLAY_MS=6e5;if(g.preview('triumphant'))done=true;}
}catch(e){}},1000);})();
