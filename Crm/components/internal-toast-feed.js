/* VALMEX internal toast feed: retries until Supabase is ready, then listens for recipient notifications. */
(function(w,d){
'use strict';
if(w.__VMX_TOAST_FEED_ACTIVE||w.__VMX_TOAST_FEED_PENDING)return;
w.__VMX_TOAST_FEED_PENDING=true;
let attempts=0,timer=null;
function init(){
 const db=w.VALMEX_DB;
 if(!db){if(++attempts<60){timer=setTimeout(init,500);return;}w.__VMX_TOAST_FEED_PENDING=false;return;}
 db.auth.getUser().then(({data,error})=>{
  if(error||!data?.user){w.__VMX_TOAST_FEED_PENDING=false;return;}
  const uid=data.user.id;let host=d.getElementById('vmx-toast-host');
  if(!host){host=d.createElement('div');host.id='vmx-toast-host';host.style.cssText='position:fixed;top:12px;right:12px;z-index:999999;display:flex;flex-direction:column;gap:8px;max-width:min(340px,calc(100vw - 24px));';d.body.appendChild(host);}
  const notificationAudio=new Audio('/assets/sounds/Notificare-interna.mp3');notificationAudio.preload='auto';
  function playNotificationSound(){try{notificationAudio.currentTime=0;const playPromise=notificationAudio.play();if(playPromise&&playPromise.catch)playPromise.catch(()=>{});}catch(e){}}
  function toast(row){playNotificationSound();const el=d.createElement('div');el.style.cssText='background:#171a22;color:white;border-left:4px solid #e30613;border-radius:10px;padding:12px 14px;box-shadow:0 8px 25px #0003;font:13px system-ui;';const h=d.createElement('strong');h.textContent=row.title||'Notificare VALMEX';const p=d.createElement('div');p.style.cssText='color:#ddd;margin-top:4px;';p.textContent=row.body||'Activitate nouă';el.append(h,p);host.append(el);while(host.children.length>3)host.firstChild.remove();setTimeout(()=>{el.style.transition='opacity .4s';el.style.opacity='0';setTimeout(()=>el.remove(),450)},4500);}
  const channel=db.channel('vmx-toast-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+uid},e=>toast(e.new)).subscribe(status=>{w.__VMX_TOAST_SUB_STATUS=status;});
  w.__VMX_TOAST_CHANNEL=channel;w.__VMX_TOAST_FEED_ACTIVE=true;w.__VMX_TOAST_FEED_PENDING=false;
 }).catch(()=>{w.__VMX_TOAST_FEED_PENDING=false;});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window,document);
