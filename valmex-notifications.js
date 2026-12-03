/* VALMEX native Web Push: consent-gated, idempotent initialization with retry. */
(function(){'use strict';
var PUSH='valmexPushConsentV2',KEY='valmexCookieConsentV2',VISITOR='valmex_auto_tracker_visitor_v1';
var VAPID='BNaLaim8jLCDYNnQ5ykaloCAQH0PdguayJUd079eUp4YemStN7O-CT0zZlxPwISWFgUlRfwsuWoXogJ5kCoFnbg';
var URL='https://qejnbbzhpvfjeqzwotwt.supabase.co',FN='valmex-native-push-subscribe',running=false,done=false;
// Retirează doar vechiul service worker OneSignal; nu atinge Web Push nativ sau FCM CRM.
async function removeLegacyPush(){
 try{
  if(!('serviceWorker' in navigator))return;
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
removeLegacyPush();
function bytes(s){var pad='='.repeat((4-s.length%4)%4),raw=atob((s+pad).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
function consent(){try{return localStorage.getItem(KEY)==='accepted'&&localStorage.getItem(PUSH)==='accepted'}catch(_){return false}}
async function start(prompt){if(running||done||!consent())return;running=true;try{
 if(!('Notification'in window)||!('serviceWorker'in navigator)||!('PushManager'in window)||Notification.permission==='denied')return;
 var permission=Notification.permission;if(permission==='default'&&prompt)permission=await Notification.requestPermission();if(permission!=='granted')return;
 var reg=await navigator.serviceWorker.register('/native-push/sw.js',{scope:'/native-push/'});await reg.update();
 var sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(VAPID)});
 var key='';try{key=localStorage.getItem(VISITOR)||''}catch(_){}
 var r=await fetch(URL+'/functions/v1/'+FN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription:sub.toJSON(),origin:location.origin,visitor_key:key})});
 if(!r.ok)throw new Error('subscription endpoint returned '+r.status);var result=await r.json();if(result&&result.ok){done=true;if(!result.linked)console.warn('VALMEX Push: subscription saved, visitor linkage pending.')}else throw new Error('unexpected subscription response');
 }catch(e){console.warn('VALMEX native Push initialization failed; will retry when page becomes active.',e)}finally{running=false}}
document.addEventListener('valmex:consent-accepted',function(){start(false)});
document.addEventListener('visibilitychange',function(){if(!document.hidden&&'Notification'in window&&Notification.permission==='granted')start(false)});
window.addEventListener('focus',function(){if('Notification'in window&&Notification.permission==='granted')start(false)});
function init(){if(consent()&&Notification.permission==='granted')start(false)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();