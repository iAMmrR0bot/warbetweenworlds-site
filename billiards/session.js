(function(global){"use strict";var CONFIG={url:"https://qhcsnngvsdhaesrixaro.supabase.co",anonKey:"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFoY3Nubmd2c2RoYWVzcml4YXJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNTQ5NDksImV4cCI6MjExMTYzMDk0OX0.SWDRK_WytS0-F3b2DMfH-MCab9cUvee3uVF6QZT7zf4",runnerUrl:"https://qhcsnngvsdhaesrixaro.supabase.co/functions/v1/runner?forceFunctionRegion=us-west-2"};var STORE_KEY="wbw_sb_session_v1";var listeners=[];
// Explicit sign-in/out starts a new generation even if the same user signs back in.
var authEpoch = 0;
var lastObservedSession = load();

function sameSession(a, b) {
  if (!a || !b) return a === b;
  if ((a.user && a.user.id) !== (b.user && b.user.id)) return false;
  if (a.access_token === b.access_token && a.refresh_token === b.refresh_token) return true;
  // Another tab can rotate both tokens. Supabase keeps the session_id for that login.
  var previous = inv96Jwt(a.access_token), current = inv96Jwt(b.access_token);
  return !!(previous && current && previous.session_id && previous.session_id === current.session_id);
}

function authGeneration(current = load()) {
  if (!sameSession(lastObservedSession, current)) authEpoch++;
  lastObservedSession = current;
  return authEpoch;
}
function load(){try{var r=global.localStorage.getItem(STORE_KEY);return r?JSON.parse(r):null}catch(e){return null}}function save(s, rotation){
  if (!rotation) authEpoch++;
  lastObservedSession = s;
  try{if(s)global.localStorage.setItem(STORE_KEY,JSON.stringify(s));else global.localStorage.removeItem(STORE_KEY)}catch(e){}listeners.slice().forEach((function(cb){try{cb(s)}catch(e){}}))}function session(){return load()}function getUser(){var s=load();return s?s.user:null}function setSession(j, rotation){if(!j||!j.access_token)return null;var s={access_token:j.access_token,refresh_token:j.refresh_token||null,expires_at:j.expires_at||(j.expires_in?Math.floor(Date.now()/1e3)+j.expires_in:null),user:j.user||null};save(s, rotation === true);return s}function headers(extra,s){var h={apikey:CONFIG.anonKey,"Content-Type":"application/json"};h.Authorization="Bearer "+(s&&s.access_token?s.access_token:CONFIG.anonKey);if(extra)for(var k in extra)h[k]=extra[k];return h}function errFrom(status,body,text){var msg=body&&(body.message||body.msg||body.error_description||body.error)||text||"HTTP "+status;var e=new Error(msg);e.status=status;e.body=body||null;e.code=body&&(body.code||body.error)||null;return e}
function refreshForRead129(signal) {
  if (!signal) return refresh();
  return new Promise(function (resolve, reject) {
    function stop() {
      signal.removeEventListener('abort', stop);
      reject(new DOMException('Request canceled', 'AbortError'));
    }
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, {once:true});
    refresh().then(function (result) {
      signal.removeEventListener('abort', stop);
      resolve(result);
    }, function (error) {
      signal.removeEventListener('abort', stop);
      reject(error);
    });
  });
}
async function raw(path,opts,isRetry){opts=opts||{};/*! PREAUTH1 */if(!isRetry&&String(path).indexOf("/auth/v1/")!==0){var pre1=load();if(pre1&&pre1.refresh_token&&pre1.expires_at&&pre1.expires_at*1e3<Date.now()+6e4){try{await refreshForRead129(opts.signal)}catch(e){if(e&&e.name==="AbortError")throw e}}}var requestSession=load(),generation=isRetry?null:authGeneration(requestSession);var res=await fetch(CONFIG.url+path,{method:opts.method||"GET",headers:headers(opts.headers,requestSession),body:opts.body!=null?JSON.stringify(opts.body):undefined,signal:opts.signal});var text=await res.text();var body=null;try{body=text?JSON.parse(text):null}catch(e){body=null}if(res.status===401&&!isRetry&&generation===authGeneration()&&load()&&load().refresh_token&&path.indexOf("/auth/v1/")!==0){var r=await refreshForRead129(opts.signal);if(r&&r.ok&&generation===authGeneration())return raw(path,opts,true)}if(!res.ok){try{if(typeof window!=="undefined"&&window.WBW_REPORT_ERROR&&String(path).indexOf("/rest/v1/client_errors")!==0&&!(res.status===404&&/^\/rest\/v1\/(message_reactions|rpc\/lobby_controls|rpc\/game_dice_proof|rpc\/home_bundle|rpc\/presence_beat2|rpc\/get_attack_prefs|rpc\/set_attack_prefs)(\?|$)/.test(String(path)))){/*! FIX93_ERRORS */ /*! GLITCH1_QUIET */ /*! HOMEBUNDLE1 quiet 404 */var why93=body&&typeof body==="object"?[String(body.code==null?"":body.code),String(body.message||body.error||"").split(":")[0]].filter((function(v){return/^[A-Za-z0-9_]{1,40}$/.test(v)})).join(" "):"";window.WBW_REPORT_ERROR({kind:"fetch",message:"request failed: "+res.status+" "+String(path).split("?")[0]+(why93?" ["+why93+"]":""),stack:null})}}catch(e){}throw errFrom(res.status,body,text)}return body}/*! PREAUTH1 */try{if(global.document&&global.document.addEventListener)global.document.addEventListener("visibilitychange",(function(){if(global.document.visibilityState!=="visible")return;var s=load();if(s&&s.refresh_token&&s.expires_at&&s.expires_at*1e3<Date.now()+12e4)refresh()}))}catch(e){}async function authCall(path,body){try{var j=await raw(path,{method:"POST",body},true);return{ok:true,data:j}}catch(e){return{ok:false,error:e.body&&(e.body.code||e.body.error)||"auth-error",message:e.message,status:e.status}}}async function requestOtp(email,opts){opts=opts||{};var body={email,shouldCreateUser:opts.create!==false};if(opts.data)body.data=opts.data;var r=await authCall("/auth/v1/otp",body);if(r.ok)inv96OtpMark(email);/*! FIX96_INVITE */return r.ok?{ok:true}:r}async function verifyOtp(email,token){var r=await authCall("/auth/v1/verify",{email,token:String(token),type:"email"});if(!r.ok)return r;var s=setSession(r.data);return{ok:true,session:s,user:s?s.user:null}}async function signInPassword(email,password){var r=await authCall("/auth/v1/token?grant_type=password",{email,password});if(!r.ok)return r;var s=setSession(r.data);return{ok:true,session:s,user:s?s.user:null}}var refreshInFlight = null;
function refresh() {
  var generation = authGeneration();
  var session = lastObservedSession;
  if (!session || !session.refresh_token) return Promise.resolve({ok:false, error:'no-session'});
  var usedToken = session.refresh_token;
  if (refreshInFlight && refreshInFlight.generation === generation && refreshInFlight.token === usedToken) {
    return refreshInFlight.promise;
  }
  var operation = {generation:generation, token:usedToken};
  refreshInFlight = operation;
  operation.promise = authCall('/auth/v1/token?grant_type=refresh_token', {refresh_token:usedToken}).then(function (result) {
    if (authGeneration() !== generation) return {ok:false, error:'session-changed'};
    var current = lastObservedSession;
    if (current.refresh_token !== usedToken) return {ok:true, session:current, user:current.user || null};
    if (!result.ok) {
      if (result.status === 400 || result.status === 401) save(null);
      return result;
    }
    var next = setSession(result.data, true);
    if (authGeneration() !== generation) return {ok:false, error:'session-changed'};
    return {ok:true, session:next, user:next ? next.user : null};
  }).catch(function () {
    return {ok:false, error:'network'};
  }).finally(function () {
    if (refreshInFlight === operation) refreshInFlight = null;
  });
  return operation.promise;
}

async function signOut(){
  // Begin revoking the current credential before discarding it locally.
  var logout = raw("/auth/v1/logout",{method:"POST"},true);
  save(null);
  try { await logout; } catch(e) {}
  return {ok:true};
}
function rpc(name,args,signal){return raw("/rest/v1/rpc/"+name,{method:"POST",body:args||{},signal:signal})}function insert(table,row){return raw("/rest/v1/"+table,{method:"POST",body:row,headers:{Prefer:"return=minimal"}})}function select(path,signal){return raw("/rest/v1/"+path,{method:"GET",signal:signal})}function update(path,body){return raw("/rest/v1/"+path,{method:"PATCH",body})}function onAuthChange(cb){listeners.push(cb);return function(){listeners=listeners.filter((function(x){return x!==cb}))}}
/*! FIX96_INVITE */var INV96_OTP_KEY="wbw_onlineinv96_otp",INV96_LINK=null;function inv96OtpMark(email){try{global.localStorage.setItem(INV96_OTP_KEY,JSON.stringify({e:String(email||"").trim().toLowerCase(),t:Date.now()}))}catch(e){}}function inv96Jwt(t){try{var s=global.atob(String(t).split(".")[1].replace(/-/g,"+").replace(/_/g,"/"));try{s=decodeURIComponent(escape(s))}catch(e){}return JSON.parse(s)}catch(e){return null}}function inv96Fragment(){var h="";try{h=String(global.location.hash||"")}catch(e){return}if(!/^#(?:[^#]*&)?(?:access_token|error_code|error)=/.test(h))return;var q={};h.slice(1).split("&").forEach((function(kv){var i=kv.indexOf("=");if(i<1)return;try{q[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1).replace(/\+/g," "))}catch(e){}}));if(!q.access_token&&!q.error&&!q.error_code)return;try{global.history.replaceState(null,"",global.location.pathname+global.location.search)}catch(e){}if(!q.access_token){INV96_LINK="dead";return}var p=inv96Jwt(q.access_token),m=null;try{m=JSON.parse(global.localStorage.getItem(INV96_OTP_KEY)||"null")}catch(e){}var email=p&&p.email?String(p.email).trim().toLowerCase():"";if(!p||!p.sub||!email||!m||m.e!==email||!(Date.now()-m.t<36e5)||p.exp&&p.exp*1e3<Date.now()){INV96_LINK="refused";return}setSession({access_token:q.access_token,refresh_token:q.refresh_token||null,expires_at:+q.expires_at||null,expires_in:+q.expires_in||null,user:{id:p.sub,email}});try{global.localStorage.removeItem(INV96_OTP_KEY)}catch(e){}INV96_LINK="ok"}
/*! FIX100_GOOGLE */var G100_KEY="wbw_g100_pkce",G100_TTL=36e5,G100={state:null,kind:null,net:false,wait:[],noted:false,reopened:false};function g100B64(b){var s="";for(var i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return global.btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}function g100Start(){var c=global.crypto;if(!c||!c.getRandomValues||!c.subtle||!global.TextEncoder)return Promise.resolve({ok:false});var r=new Uint8Array(48);c.getRandomValues(r);var v=g100B64(r);return c.subtle.digest("SHA-256",(new global.TextEncoder).encode(v)).then((function(d){var ch=g100B64(new Uint8Array(d)),back=null;try{global.localStorage.setItem(G100_KEY,JSON.stringify({v,t:Date.now()}));back=JSON.parse(global.localStorage.getItem(G100_KEY)||"null")}catch(e){back=null}if(!back||back.v!==v)return{ok:false};global.location.assign(CONFIG.url+"/auth/v1/authorize?provider=google&redirect_to="+encodeURIComponent(global.location.origin+global.location.pathname)+"&code_challenge="+encodeURIComponent(ch)+"&code_challenge_method=s256");return{ok:true}}),(function(){return{ok:false}}))}function g100Peek(){var m=null;try{m=JSON.parse(global.localStorage.getItem(G100_KEY)||"null")}catch(e){m=null}var age=m&&typeof m.t==="number"?Date.now()-m.t:-1;return m&&typeof m.v==="string"&&/^[A-Za-z0-9_-]{43,128}$/.test(m.v)&&age>=0&&age<G100_TTL?m.v:null}function g100Take(){var v=g100Peek();try{global.localStorage.removeItem(G100_KEY)}catch(e){}return v}function g100Settle(kind){G100.state="done";G100.kind=kind;var w=G100.wait;G100.wait=[];w.forEach((function(cb){try{cb()}catch(e){}}))}function g100Load(){var loc=global.location,sp=null;try{sp=new URLSearchParams(loc.search||"")}catch(e){return}var code=sp.get("code"),err=sp.get("error")||sp.get("error_code"),hashErr=false;if(!code&&!err){if(!/^#(?:[^#]*&)?(?:error|error_code)=/.test(String(loc.hash||""))||!g100Peek())return;hashErr=true;err="error"}["code","error","error_code","error_description"].forEach((function(k){sp.delete(k)}));var qs=sp.toString();try{global.history.replaceState(null,"",loc.pathname+(qs?"?"+qs:"")+(hashErr?"":loc.hash))}catch(e){}var v=g100Take();if(err){g100Settle(/access_denied/i.test(err)?"cancel":"error");return}if(!v||!/^[A-Za-z0-9._~-]{8,512}$/.test(code)){g100Settle("refused");return}G100.state="pending";var live=true;var to=global.setTimeout((function(){if(!live)return;live=false;G100.net=true;g100Settle("failed")}),2e4);authCall("/auth/v1/token?grant_type=pkce",{auth_code:code,code_verifier:v}).then((function(r){if(!live)return;live=false;global.clearTimeout(to);var d=r&&r.ok?r.data:null;var s=d&&d.access_token&&d.user&&d.user.id?setSession(d):null;if(!s)G100.net=!!(r&&!r.status&&/failed to fetch|networkerror|load failed|network request failed/i.test(String(r.message||"")));g100Settle(s?"ok":"failed")}),(function(){if(!live)return;live=false;global.clearTimeout(to);G100.net=true;g100Settle("failed")}))}var G100_API={start:g100Start,hold:function(cb){if(G100.state!=="pending")return false;G100.wait.push(cb);return true},note:function(){if(G100.state!=="done"||G100.noted||G100.kind==="ok")return null;return{kind:G100.kind,net:G100.net}},dismiss:function(){G100.noted=true},reopen:function(){if(G100.state!=="done"||G100.reopened||G100.kind==="ok")return false;G100.reopened=true;return true},outcome:function(){return G100.state==="done"?G100.kind:G100.state}};// Auth merges these independent true flags. Keep other metadata server-side.
// The data is player-editable and cannot authorize a cosmetic or currency.
async function dashMilestones(id,flags){
  const generation=authGeneration();
  function check(){
    if(!id||load()?.user?.id!==id||generation!==authGeneration())throw Error('profile changed');
  }
  check();
  const session=load();
  if(session.refresh_token&&session.expires_at&&session.expires_at*1000<Date.now()+60000){
    await refreshForRead129();
    check();
  }
  const data={};
  for(const key of Object.keys(flags))if(/^cd2_(scarab|moon|vessel|key|sun|crown|king|ch[2-6])$/.test(key)&&flags[key]===true)data[key]=true;
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),10000);
  try{
    const opts=Object.keys(data).length?{method:'PUT',body:{data}}:{method:'GET'};
    opts.signal=abort.signal;
    const result=await raw('/auth/v1/user',opts);
    check();
    return result;
  }finally{clearTimeout(timeout);}
}
global.WBW_SB={dashMilestones,config:CONFIG,url:CONFIG.url,anonKey:CONFIG.anonKey,session,authGeneration,getUser,requestOtp,verifyOtp,signInPassword,refresh,signOut,rpc,select,update,insert,onAuthChange,_setSession:setSession};})(window);