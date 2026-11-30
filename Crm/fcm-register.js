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
function ensureButton(){
 if(d.getElementById('vm-fcm-enable'))return;
 const top=d.querySelector('#vm-globalbar .right,.vm-top,.top');if(!top)return;
 const btn=d.createElement('button');btn.id='vm-fcm-enable';btn.type='button';
 btn.textContent=isConfigured()?'Activează notificările CRM':'FCM în configurare';
 btn.disabled=!isConfigured();
 btn.title=isConfigured()?'Activează notificările CRM pe acest dispozitiv':'Completează mai întâi Crm/fcm-config.js';
 btn.style.cssText='border:1px solid #e5e5e5;border-radius:8px;background:#fff;padding:8px 10px;font-size:11px;font-weight:700;color:#222;margin:0 0 8px;'+((top.classList.contains('right')&&top.closest('#vm-globalbar'))?'width:100%;':'')+(isConfigured()?'':'opacity:.65;cursor:not-allowed');
 top.appendChild(btn);btn.addEventListener('click',activate);
}

async function restoreButtonState(){
 const btn=d.getElementById('vm-fcm-enable');if(!btn)return;
 if(!isConfigured()||!w.VALMEX_DB||!('Notification' in w)||Notification.permission!=='granted')return;
 try{
  await addFirebase();if(!w.firebase.apps.length)w.firebase.initializeApp(CONFIG.webConfig);
  const sw=await navigator.serviceWorker.register('/Crm/fcm-sw.js',{scope:'/Crm/'});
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
  const sw=await navigator.serviceWorker.register('/Crm/fcm-sw.js',{scope:'/Crm/'});
  const token=await messaging.getToken({vapidKey:CONFIG.vapidKey,serviceWorkerRegistration:sw});
  if(!token)throw Error('Firebase nu a returnat tokenul dispozitivului.');
  const {data:{user},error:userError}=await w.VALMEX_DB.auth.getUser();if(userError||!user?.id)throw Error('Sesiunea CRM nu este validă.');
  const ua=navigator.userAgent||'CRM device';
  const {error}=await w.VALMEX_DB.from('crm_fcm_devices').upsert({user_id:user.id,fcm_token:token,device_label:ua.slice(0,180),active:true,last_seen_at:new Date().toISOString()}, {onConflict:'fcm_token'});
  if(error)throw error;
  if(btn){btn.textContent='Notificările CRM active';btn.disabled=false;}
  alert('Notificările CRM au fost activate pentru acest dispozitiv.');
 }catch(e){if(btn){btn.disabled=false;btn.textContent='Activează notificările CRM'}alert(e?.message||String(e));}
 finally{busy=false}
}
function init(){ensureButton();restoreButtonState();if(w.VALMEX_DB?.auth){w.VALMEX_DB.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')removeTokenRecord();});}}
async function removeTokenRecord(){try{if(!CONFIG?.webConfig||!CONFIG?.vapidKey||!w.firebase?.messaging)return;const m=w.firebase.messaging();const token=await m.getToken({vapidKey:CONFIG.vapidKey});if(token)await w.VALMEX_DB.from('crm_fcm_devices').delete().eq('fcm_token',token);}catch(e){console.warn('FCM token cleanup',e)}}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})(window,document);
