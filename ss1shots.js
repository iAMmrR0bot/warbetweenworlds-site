/*! SS1SHOTS TEST-ONLY screenshot harness. Lives only on branch claude/signin-save-shots, never ships. */
(function(){'use strict';
var same=function(u){try{return new URL(u,location.href).origin===location.origin}catch(e){return false}};
var _f=window.fetch;window.fetch=function(u){var url=typeof u==='string'?u:(u&&u.url);return same(url)?_f.apply(this,arguments):Promise.reject(new TypeError('ss1shots: offline'))};
var _o=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){if(!same(u))throw new Error('ss1shots: offline');return _o.apply(this,arguments)};
if(navigator.sendBeacon)navigator.sendBeacon=function(){return false};
window.WebSocket=function(){throw new Error('ss1shots: offline')};
try{Object.defineProperty(navigator,'serviceWorker',{value:undefined,configurable:true})}catch(e){}
var UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7.5 Mobile/15E148 Safari/604.1';
try{Object.defineProperty(navigator,'userAgent',{get:function(){return UA},configurable:true})}catch(e){}
try{Object.defineProperty(navigator,'standalone',{get:function(){return false},configurable:true})}catch(e){}
try{Object.defineProperty(navigator,'maxTouchPoints',{get:function(){return 5},configurable:true})}catch(e){}
var Q=new URLSearchParams(location.search),S=Q.get('s')||'door';
try{localStorage.clear()}catch(e){}
if(S==='block'){var orig=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('blocked','SecurityError')}}
if(S==='door'||S==='block'){window.addEventListener('load',function(){setTimeout(function(){try{window.showFrontDoorChoice()}catch(e){document.title='ERR '+e.message}},2500)})}
if(S==='sheet'){window.addEventListener('load',function(){setTimeout(function(){try{window.wbwInstall.open('ss1');var o=document.getElementById('inst-sheet');if(o){o.classList.remove('hidden');o.style.zIndex='2147483001';o.style.display='flex'}}catch(e){document.title='ERR '+e.message}},2500)})}
})();
