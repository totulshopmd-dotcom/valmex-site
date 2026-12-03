/* VALMEX CRM FCM client registration — isolated from OneSignal.
   Configure window.VALMEX_FCM_CONFIG in a private/public Firebase config file with
   webConfig and vapidKey before enabling registration. Firebase web config is public. */
(function(w,d){
'use strict';
const CONFIG=w.VALMEX_FCM_CONFIG;
const firebaseVersion='10.13.2';
let busy=false;
function addFirebase(){
 return new Promise((resolve,reject)=>{
  if(w.firebase?.messaging){resolve();return;}
  const app=d.createElement('script');app.src='https://www.gstatic.com/firebasejs/'+firebaseVersion+'/firebase-app-compat.js';
  app.onload=()=>{const msg=d.createElement('script');msg.src='https://www.gstatic.com/firebasejs/'+firebaseVersion+'/firebase-messaging-compat.js';msg.onload=resolve;msg.onerror=()=>reject(Error('Firebase Messaging script failed'));d.head.appendChild(msg);};
  app.onerror=()=>reject(Error('Firebase App script failed'));d.head.appendChild(app);
 });
}
function isConfigured(){const c=CONFIG?.webConfig;return !!(c?.apiKey&&c?.authDomain&&c?.projectId&&c?.messagingSenderId&&c?.appId&&CONFIG?.vapidKey);}
function showActivationPopup(){
 if(d.getElementById('vm-fcm-popup')||!isConfigured()||!('Notification' in w))return;
 if(Notification.permission==='granted')return;
 try{if(localStorage.getItem('valmex_fcm_popup_seen')==='1')return;}catch(e){}
 const overlay=d.createElement('div');overlay.id='vm-fcm-popup';overlay.style.cssText='position:fixed;inset:0;background:#10182799;z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px;font-family:Arial,sans-serif';
 overlay.innerHTML='<div style="max-width:390px;width:100%;background:#fff;border-radius:18px;padding:24px;box-shadow:0 20px 70px #0004;color:#172033"><div style="font-weight:900;font-size:19px;margin-bottom:10px">Notificări VALMEX CRM</div><div style="font-size:14px;line-height:1.6;color:#566274;margin-bottom:20px">Activează notificările pentru a primi mesaje, lead-uri, oferte și sarcini importante chiar dacă CRM nu este deschis.</div><button id="vm-fcm-enable" style="width:100%;border:0;border-radius:11px;background:#e30613;color:#fff;padding:13px;font-weight:800;font-size:14px;cursor:pointer">Activează notificările</button><button id="vm-fcm-dismiss" style="width:100%;border:0;background:transparent;color:#697586;padding:12px;margin-top:5px;cursor:pointer">Mai târziu</button></div>';
 d.body.appendChild(overlay);
 const mark=()=>{try{localStorage.setItem('valmex_fcm_popup_seen','1')}catch(e){}};
 overlay.querySelector('#vm-fcm-dismiss').onclick=()=>{mark();overlay.remove()};
 overlay.querySelector('#vm-fcm-enable').onclick=activate;
}

async function restoreButtonState(){
 const btn=d.getElementById('vm-fcm-enable');if(!btn)return;
 if(!isConfigured()||!w.VALMEX_DB||!('Notification' in w)||Notification.permission!=='granted')return;
 try{
  await addFirebase();if(!w.firebase.apps.length)w.firebase.initializeApp(CONFIG.webConfig);
  const sw=await navigator.serviceWorker.register('/Crm/fcm-sw.js?v=20261203-brand1',{scope:'/Crm/'});
  const token=await w.firebase.messaging().getToken({vapidKey:CONFIG.vapidKey,serviceWorkerRegistration:sw});if(!token)return;
  const {data:{user},error:userError}=await w.VALMEX_DB.auth.getUser();if(userError||!user?.id)return;
  const {data,error}=await w.VALMEX_DB.from('crm_fcm_devices').select('id,active').eq('user_id',user.id).eq('fcm_token',token).maybeSingle();
  if(!error&&data?.active){btn.textContent='Notificările CRM active';btn.disabled=false;btn.title='Notificările sunt activate pe acest dispozitiv';}
 }catch(e){console.warn('FCM status restore failed',e)}
}
async function activate(){
 if(busy)return;busy=true;const btn=d.getElementById('vm-fcm-enable');if(btn){btn.disabled=true;btn.textContent='Se activează…'}
 try{
  if(!isConfigured()||!w.VALMEX_DB)throw Error('FCM nu este configurat încă. Completează Crm/fcm-config.js cu Firebase Web App și cheia VAPID.');
  if(!('Notification' in w)||!('serviceWorker' in navigator))throw Error('Browserul nu suportă notificări web.');
  const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Permisiunea pentru notificări nu a fost acordată.');
  await addFirebase();if(!w.firebase.apps.length)w.firebase.initializeApp(CONFIG.webConfig);
  const messaging=w.firebase.messaging();
  const sw=await navigator.serviceWorker.register('/Crm/fcm-sw.js?v=20261203-brand1',{scope:'/Crm/'});
  const token=await messaging.getToken({vapidKey:CONFIG.vapidKey,serviceWorkerRegistration:sw});
  if(!token)throw Error('Firebase nu a returnat tokenul dispozitivului.');
  const {data:{user},error:userError}=await w.VALMEX_DB.auth.getUser();if(userError||!user?.id)throw Error('Sesiunea CRM nu este validă.');
  const ua=navigator.userAgent||'CRM device';
  const {error}=await w.VALMEX_DB.from('crm_fcm_devices').upsert({user_id:user.id,fcm_token:token,device_label:ua.slice(0,180),active:true,last_seen_at:new Date().toISOString()}, {onConflict:'fcm_token'});
  if(error)throw error;
  if(btn){btn.textContent='Notificările CRM active';btn.disabled=false;}const pop=d.getElementById('vm-fcm-popup');if(pop)pop.remove();try{localStorage.setItem('valmex_fcm_popup_seen','1')}catch(e){}
  alert('Notificările CRM au fost activate pentru acest dispozitiv.');
 }catch(e){if(btn){btn.disabled=false;btn.textContent='Activează notificările'}alert(e?.message||String(e));}
 finally{busy=false}
}
function init(){showActivationPopup();restoreButtonState();if(w.VALMEX_DB?.auth){w.VALMEX_DB.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')removeTokenRecord();});}}
async function removeTokenRecord(){try{if(!CONFIG?.webConfig||!CONFIG?.vapidKey||!w.firebase?.messaging)return;const m=w.firebase.messaging();const token=await m.getToken({vapidKey:CONFIG.vapidKey});if(token)await w.VALMEX_DB.from('crm_fcm_devices').delete().eq('fcm_token',token);}catch(e){console.warn('FCM token cleanup',e)}}
w.VALMEX_FCM=Object.freeze({activate,status:async function(){return {permission:('Notification'in w)?Notification.permission:'unsupported',configured:isConfigured()}}});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})(window,document);
