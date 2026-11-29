/* VALMEX internal toast feed with grouped chat reminders (60s x 3). */
(function(w,d){
'use strict';
if(w.__VMX_TOAST_FEED_ACTIVE||w.__VMX_TOAST_FEED_PENDING)return;
w.__VMX_TOAST_FEED_PENDING=true;
let attempts=0;
const pending=new Map();
function init(){
 const db=w.VALMEX_DB;
 if(!db){if(++attempts<60){setTimeout(init,500);return;}w.__VMX_TOAST_FEED_PENDING=false;return;}
 db.auth.getUser().then(({data,error})=>{
  if(error||!data?.user){w.__VMX_TOAST_FEED_PENDING=false;return;}
  const uid=data.user.id;let host=d.getElementById('vmx-toast-host');
  if(!host){host=d.createElement('div');host.id='vmx-toast-host';host.style.cssText='position:fixed;top:12px;right:12px;z-index:999999;display:flex;flex-direction:column;gap:8px;max-width:min(340px,calc(100vw - 24px));';d.body.appendChild(host);}
  const audio=new Audio('/assets/sounds/Notificare-interna.mp3');audio.preload='auto';
  function sound(){try{audio.currentTime=0;const p=audio.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
  function toast(row,reminder=false){
   sound();const el=d.createElement('div');el.style.cssText='background:#171a22;color:white;border-left:4px solid #e30613;border-radius:10px;padding:12px 14px;box-shadow:0 8px 25px #0003;font:13px system-ui;cursor:pointer;';
   const h=d.createElement('strong');h.textContent=(reminder?'REAMINTIRE · ':'')+(row.title||'Notificare VALMEX');
   const p=d.createElement('div');p.style.cssText='color:#ddd;margin-top:4px;';p.textContent=row.body||'Activitate nouă';el.append(h,p);
   el.onclick=()=>{if(row.target_url)w.location.href=row.target_url;};
   host.append(el);while(host.children.length>3)host.firstChild.remove();
   setTimeout(()=>{el.style.transition='opacity .4s';el.style.opacity='0';setTimeout(()=>el.remove(),450)},4500);
  }
  async function unread(id){try{const {data,error}=await db.from('chat_conversations').select('staff_unread_count,status').eq('id',id).maybeSingle();return !error&&data&&Number(data.staff_unread_count)>0&&data.status!=='inchis';}catch(e){return false;}}
  function stop(id){const p=pending.get(id);if(p){clearTimeout(p.timer);pending.delete(id);}}
  function schedule(id){
   const p=pending.get(id);if(!p)return;
   p.timer=setTimeout(async()=>{
    if(!(await unread(id))){stop(id);return;}
    if(p.count>=3){stop(id);return;}
    p.count++;toast(p.row,true);schedule(id);
   },60000);
  }
  function receive(row){
   const id=row?.payload?.conversation_id;if(!id){toast(row);return;}
   const existing=pending.get(id);
   if(existing){existing.row=row;return;} // Group further messages in the same conversation.
   toast(row);
   // Don't remind while the matching conversation is already open.
   const urlId=new URLSearchParams(w.location.search).get('conversation_id')||new URLSearchParams(w.location.search).get('conversation');
   if(w.location.pathname.toLowerCase().includes('/crm/chat.html')&&urlId===id)return;
   pending.set(id,{row,count:0,timer:null});schedule(id);
  }
  const channel=db.channel('vmx-toast-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+uid},e=>receive(e.new)).subscribe(status=>{w.__VMX_TOAST_SUB_STATUS=status;});
  w.__VMX_TOAST_CHANNEL=channel;w.__VMX_TOAST_FEED_ACTIVE=true;w.__VMX_TOAST_FEED_PENDING=false;
 }).catch(()=>{w.__VMX_TOAST_FEED_PENDING=false;});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window,document);
