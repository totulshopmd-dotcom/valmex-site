/* VALMEX native Web Push: consent-gated, user-activated, idempotent registration. */
(function(){'use strict';
var PUSH='valmexPushConsentV2',KEY='valmexCookieConsentV2',VISITOR='valmex_auto_tracker_visitor_v1';
var INVITE='valmexNativePushInviteSeenV1';
var VAPID='BNaLaim8jLCDYNnQ5ykaloCAQH0PdguayJUd079eUp4YemStN7O-CT0zZlxPwISWFgUlRfwsuWoXogJ5kCoFnbg';
var URL='https://qejnbbzhpvfjeqzwotwt.supabase.co',FN='valmex-native-push-subscribe',running=false,done=false,inviteTimer=null;
function read(key){try{return localStorage.getItem(key)}catch(_){return null}}
function write(key,value){try{localStorage.setItem(key,value)}catch(_){}}
function visitorKey(){
 var existing=read(VISITOR);
 if(/^[a-f0-9-]{36}$/i.test(existing||''))return existing;
 var generated='';
 try{
  if(window.crypto&&typeof window.crypto.randomUUID==='function')generated=window.crypto.randomUUID();
  else if(window.crypto&&typeof window.crypto.getRandomValues==='function'){
   var bytes=new Uint8Array(16);window.crypto.getRandomValues(bytes);
   bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
   var hex=Array.from(bytes,function(x){return x.toString(16).padStart(2,'0')}).join('');
   generated=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
  }
 }catch(_){}
 if(!/^[a-f0-9-]{36}$/i.test(generated))throw new Error('Nu s-a putut genera identificatorul vizitatorului.');
 write(VISITOR,generated);
 return generated;
}
function consent(){return read(KEY)==='accepted'&&read(PUSH)==='accepted'}
async function revokePublicSubscription(){
 try{
  if(!('serviceWorker'in navigator))return;
  const registration=await navigator.serviceWorker.getRegistration('/native-push/');
  if(!registration)return;
  const subscription=await registration.pushManager.getSubscription();
  if(!subscription)return;
  const endpoint=subscription.endpoint;
  try{
   const response=await fetch(URL+'/functions/v1/valmex-native-push-unsubscribe',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({endpoint})
   });
   if(!response.ok)console.warn('VALMEX Web Push server unsubscribe returned',response.status);
  }catch(error){console.warn('VALMEX Web Push server unsubscribe failed:',error);}
  try{await subscription.unsubscribe();}catch(error){console.warn('VALMEX browser unsubscribe failed:',error);}
  done=false;
 }catch(error){console.warn('VALMEX consent withdrawal cleanup failed:',error);}
}
async function removeLegacyPush(){
 try{
  if(!('serviceWorker'in navigator))return;
  var registrations=await navigator.serviceWorker.getRegistrations();
  for(var registration of registrations){
   var workers=[registration.active,registration.waiting,registration.installing].filter(Boolean);
   var legacy=workers.some(function(worker){return /onesignal/i.test(worker.scriptURL||'')});
   if(!legacy)continue;
   try{var oldSub=await registration.pushManager.getSubscription();if(oldSub)await oldSub.unsubscribe()}catch(_){}
   try{await registration.unregister()}catch(_){}
  }
 }catch(e){console.warn('VALMEX legacy push cleanup:',e)}
}
function bytes(s){var pad='='.repeat((4-s.length%4)%4),raw=atob((s+pad).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
function showInvite(){
 if(!consent()||done||!('Notification'in window)||Notification.permission!=='default'||read(INVITE)==='1'||document.getElementById('valmex-native-push-invite'))return;
 var box=document.createElement('aside');box.id='valmex-native-push-invite';box.setAttribute('role','region');box.setAttribute('aria-label','Notificări VALMEX');
 box.innerHTML='<div class="vnp-copy"><strong>Notificări VALMEX</strong><span>Primește informații utile despre proiectele și serviciile care te interesează.</span><small class="vnp-status" aria-live="polite"></small></div><div class="vnp-actions"><button type="button" class="vnp-later">Mai târziu</button><button type="button" class="vnp-enable">Activează</button></div>';
 var style=document.createElement('style');style.id='valmex-native-push-invite-style';
 style.textContent='#valmex-native-push-invite{position:fixed;right:16px;bottom:16px;z-index:99990;display:flex;align-items:center;gap:14px;width:min(430px,calc(100vw - 24px));padding:15px 16px;background:#fff;color:#18202b;border:1px solid #e3e7ed;border-left:4px solid #e30613;border-radius:13px;box-shadow:0 12px 36px #10182724;font:13px/1.45 Arial,system-ui,sans-serif}#valmex-native-push-invite .vnp-copy{min-width:0;flex:1;display:grid;gap:4px}#valmex-native-push-invite .vnp-copy strong{font-size:14px}#valmex-native-push-invite .vnp-copy span{color:#596273}#valmex-native-push-invite .vnp-status{color:#8a2930;min-height:0}#valmex-native-push-invite .vnp-actions{display:flex;gap:7px;flex-wrap:wrap}#valmex-native-push-invite button{border-radius:8px;padding:9px 11px;font:700 12px Arial,system-ui,sans-serif;cursor:pointer}#valmex-native-push-invite .vnp-later{border:1px solid #dce1e8;background:#fff;color:#384152}#valmex-native-push-invite .vnp-enable{border:1px solid #e30613;background:#e30613;color:#fff}#valmex-native-push-invite button:disabled{opacity:.6;cursor:wait}@media(max-width:560px){#valmex-native-push-invite{left:12px;right:12px;bottom:12px;width:auto;align-items:flex-start;flex-direction:column;gap:11px}#valmex-native-push-invite .vnp-actions{width:100%}#valmex-native-push-invite button{flex:1}}@media(prefers-reduced-motion:reduce){#valmex-native-push-invite{transition:none}}';
 document.head.appendChild(style);document.body.appendChild(box);
 var later=box.querySelector('.vnp-later'),enable=box.querySelector('.vnp-enable'),status=box.querySelector('.vnp-status');
 later.addEventListener('click',function(){write(INVITE,'1');box.remove();style.remove()});
 enable.addEventListener('click',async function(){
  enable.disabled=true;later.disabled=true;status.textContent='Se activează notificările…';
  var ok=await start(true);
  if(ok){write(INVITE,'1');box.remove();style.remove();return;}
  if('Notification'in window&&Notification.permission==='denied'){
   status.textContent='Permisiunea este blocată în browser. O poți schimba din setările site-ului.';
   write(INVITE,'1');later.disabled=false;enable.disabled=true;return;
  }
  status.textContent='Nu am putut finaliza activarea. Verifică conexiunea și încearcă din nou.';
  enable.disabled=false;later.disabled=false;
 });
}
async function start(prompt){
 if(running||done||!consent())return false;
 running=true;
 try{
  if(!('Notification'in window)||!('serviceWorker'in navigator)||!('PushManager'in window)||Notification.permission==='denied')return false;
  var permission=Notification.permission;
  if(permission==='default'&&prompt)permission=await Notification.requestPermission();
  if(permission!=='granted')return false;
  var reg=await navigator.serviceWorker.register('/native-push/sw.js?v=20261203-click2',{scope:'/native-push/'});await reg.update();
  var sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(VAPID)});
  // Create the tracker key before subscribing so the first Push registration is linked reliably.
  var key=visitorKey();
  var response=await fetch(URL+'/functions/v1/'+FN,{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({subscription:sub.toJSON(),origin:location.origin,visitor_key:key})
  });
  if(!response.ok)throw new Error('subscription endpoint returned '+response.status);
  var result=await response.json();
  if(!result||!result.ok)throw new Error('unexpected subscription response');
  done=true;
  if(!result.linked)console.warn('VALMEX Push: subscription saved, visitor linkage pending.');
  return true;
 }catch(e){console.warn('VALMEX native Push initialization failed; it can be retried from the notification prompt.',e);return false;}
 finally{running=false}
}
function scheduleInvite(){if(inviteTimer)clearTimeout(inviteTimer);if(consent())inviteTimer=setTimeout(showInvite,8000);}
document.addEventListener('valmex:consent-accepted',function(){scheduleInvite();});
document.addEventListener('valmex:consent-rejected',function(){if(inviteTimer)clearTimeout(inviteTimer);revokePublicSubscription();});
document.addEventListener('visibilitychange',function(){
 if(document.hidden)return;
 if('Notification'in window&&Notification.permission==='granted')start(false);
 else scheduleInvite();
});
window.addEventListener('focus',function(){
 if('Notification'in window&&Notification.permission==='granted')start(false);
 else scheduleInvite();
});
function init(){
 removeLegacyPush();
 if(!('Notification'in window))return;
 if(consent()){
  if(Notification.permission==='granted')start(false);
  else scheduleInvite();
 }else{
  // If consent was cleared or refused, do not leave an older server-side subscription active.
  revokePublicSubscription();
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();