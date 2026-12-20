/* VALMEX unified internal notification feed: chat vs offers/forms. Chat reminders remain 60s x3. */
(function(w,d){
'use strict';
if(w.__VMX_TOAST_FEED_ACTIVE||w.__VMX_TOAST_FEED_PENDING)return;
w.__VMX_TOAST_FEED_PENDING=true;
let attempts=0;const pending=new Map();
function init(){
 const db=w.VALMEX_DB;
 if(!db){if(++attempts<60){setTimeout(init,500);return;}w.__VMX_TOAST_FEED_PENDING=false;return;}
 db.auth.getUser().then(({data,error})=>{
  if(error||!data?.user){w.__VMX_TOAST_FEED_PENDING=false;return;}
  const uid=data.user.id;let host=d.getElementById('vmx-toast-host');
  if(!host){host=d.createElement('div');host.id='vmx-toast-host';host.style.cssText='position:fixed;top:12px;right:12px;z-index:999999;display:flex;flex-direction:column;gap:8px;max-width:min(360px,calc(100vw - 24px));';d.body.appendChild(host);}
  const chatAudio=new Audio('/assets/sounds/Notificare-interna.mp3');chatAudio.preload='auto';
  const leadAudio=new Audio('/assets/sounds/Formular-alarme.mp3');leadAudio.preload='auto';
  w.__VMX_NOTIFICATION_AUDIO_ELEMENTS=[chatAudio,leadAudio];
  function sound(type){let muted=false;try{muted=localStorage.getItem('valmex-notification-sound')==='off';}catch(e){}if(muted)return;const audio=type==='chat'?chatAudio:leadAudio;try{audio.currentTime=0;const p=audio.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
  function toast(row,reminder=false){
   const type=row?.event_type==='chat'?'chat':(row?.event_type==='lead'||row?.event_type==='offer')?'lead':'other';sound(type);
   const color=type==='chat'?'#16a34a':type==='lead'?'#d97706':'#64748b';
   const title=type==='chat'?'Mesaj nou în chat VALMEX':type==='lead'?(row.event_type==='offer'?'Ofertă nouă':'Solicitare nouă din website'):'Notificare VALMEX';
   const el=d.createElement('div');el.style.cssText='background:#171a22;color:white;border-left:4px solid '+color+';border-radius:10px;padding:12px 14px;box-shadow:0 8px 25px #0003;font:13px system-ui;cursor:pointer;';
   const h=d.createElement('strong');h.textContent=(reminder?'REAMINTIRE · ':'')+(row.title||title);
   const p=d.createElement('div');p.style.cssText='color:#ddd;margin-top:4px;';p.textContent=row.body||'Activitate nouă';el.append(h,p);
   el.onclick=()=>{let target=row.target_url||'';if(!target){const conversationId=row?.payload?.conversation_id;if(type==='chat'&&conversationId)target='chat.html?conversation_id='+encodeURIComponent(conversationId);else if(row?.event_type==='offer')target='oferte.html';else if(type==='lead')target='lead-tracker.html';}if(target){try{const u=new URL(target,w.location.href);if(u.origin===w.location.origin&&u.pathname.toLowerCase().includes('/crm/')&&typeof w.VALMEX_OPEN_MODAL_MODULE==='function'){w.VALMEX_OPEN_MODAL_MODULE(u.href,'Notificare CRM');return}}catch(e){}w.location.href=target;}};
   host.append(el);while(host.children.length>3)host.firstChild.remove();
   setTimeout(()=>{el.style.transition='opacity .4s';el.style.opacity='0';setTimeout(()=>el.remove(),450)},5000);
  }
  async function unread(id){
   try{
    const {data:conversation,error}=await db.from('chat_conversations').select('staff_unread_count,status,client_id,project_id').eq('id',id).maybeSingle();
    if(error||!conversation||Number(conversation.staff_unread_count)<=0||conversation.status==='inchis')return false;
    if(conversation.client_id){
     const {data:client,error:clientError}=await db.from('clients').select('deleted_at').eq('id',conversation.client_id).maybeSingle();
     if(clientError||!client||client.deleted_at)return false;
    }
    if(conversation.project_id){
     const {data:project,error:projectError}=await db.from('projects').select('deleted_at,client_id').eq('id',conversation.project_id).maybeSingle();
     if(projectError||!project||project.deleted_at)return false;
     if(project.client_id){
      const {data:client,error:clientError}=await db.from('clients').select('deleted_at').eq('id',project.client_id).maybeSingle();
      if(clientError||!client||client.deleted_at)return false;
     }
    }
    return true;
   }catch(e){return false;}
  }
  function stop(id){const p=pending.get(id);if(p){clearTimeout(p.timer);pending.delete(id);}}
  function schedule(id){const p=pending.get(id);if(!p)return;p.timer=setTimeout(async()=>{if(!(await unread(id))){stop(id);return;}if(p.count>=3){stop(id);return;}p.count++;toast(p.row,true);schedule(id);},60000);}
  const seen=new Set();let connectedOnce=false,lastConnectedAt=null;
  function receive(row){if(!row?.id||seen.has(row.id))return;seen.add(row.id);if(seen.size>500){const first=seen.values().next().value;seen.delete(first);}const id=row?.payload?.conversation_id;if(row?.event_type!=='chat'||!id){toast(row);return;}const existing=pending.get(id);if(existing){existing.row=row;return;}toast(row);pending.set(id,{row,count:0,timer:null});schedule(id);}
  if(w.__VMX_TOAST_CHANNEL&&db){try{db.removeChannel(w.__VMX_TOAST_CHANNEL);}catch(e){}}
  const channel=db.channel('vmx-toast-'+uid)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+uid},e=>receive(e.new))
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+uid},e=>{
    const row=e.new,id=row?.payload?.conversation_id;
    if(row?.event_type==='chat'&&row?.read_at&&id)stop(id);
   })
   .subscribe(status=>{w.__VMX_TOAST_SUB_STATUS=status;if(status==='SUBSCRIBED'){if(!connectedOnce){connectedOnce=true;lastConnectedAt=new Date().toISOString();}else{const cutoff=lastConnectedAt;lastConnectedAt=new Date().toISOString();if(cutoff){db.from('crm_notifications').select('id,event_type,title,body,target_url,payload,created_at').eq('recipient_id',uid).gt('created_at',cutoff).order('created_at',{ascending:true}).limit(100).then(({data,error})=>{if(error){console.warn('VALMEX toast reconnect reconciliation failed',error);return;} (data||[]).forEach(receive);}).catch(e=>console.warn('VALMEX toast reconnect reconciliation failed',e));}}}});
  w.__VMX_TOAST_CHANNEL=channel;w.__VMX_TOAST_FEED_ACTIVE=true;w.__VMX_TOAST_FEED_PENDING=false;
 }).catch(()=>{w.__VMX_TOAST_FEED_PENDING=false;});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window,document);
