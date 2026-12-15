/* VALMEX CRM — persistent dashboard telephony panel.
 * UI and read-only CRM integration only. No PBX calls are initiated here.
 */
(function () {
  'use strict';
  const STYLE = `
#vm-phone-dock{position:fixed;right:22px;bottom:22px;z-index:2147482000;font:13px Inter,Arial,sans-serif;color:#20242c}
#vm-phone-trigger{position:relative;display:grid;place-items:center;width:58px;height:58px;padding:0;border:0;border-radius:50%;background:#e30613;color:#fff;box-shadow:0 8px 24px #10182835;cursor:pointer;transition:transform .18s,box-shadow .18s}
#vm-phone-trigger:hover{transform:translateY(-2px);box-shadow:0 12px 30px #10182845}
#vm-phone-trigger:focus-visible{outline:3px solid #e30613;outline-offset:4px}
#vm-phone-trigger .vm-phone-symbol{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;font-size:0}
#vm-phone-trigger .vm-phone-symbol svg{display:block;width:27px;height:27px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#vm-phone-trigger strong,#vm-phone-trigger small,#vm-phone-chevron{display:none!important}
#vm-phone-badge{position:absolute;top:-3px;right:-3px;display:none;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 5px;border:2px solid #fff;border-radius:20px;background:#20242c;color:#fff;font-size:10px;font-weight:800}
#vm-phone-badge.show{display:inline-flex}
#vm-phone-panel{position:absolute;right:0;bottom:72px;width:min(410px,calc(100vw - 24px));max-height:min(590px,72dvh);overflow-y:auto;overscroll-behavior:contain;background:#fff;border:1px solid #e5e9ef;border-radius:22px;box-shadow:0 24px 72px rgba(16,24,40,.22);transform-origin:bottom right;animation:vmPhonePanelIn .2s cubic-bezier(.2,.75,.25,1);scrollbar-width:thin;scrollbar-color:#d8dde5 transparent}
#vm-phone-panel[hidden]{display:none}
@keyframes vmPhonePanelIn{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
.vm-phone-panel-head{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:14px;padding:17px 19px 15px;background:rgba(255,255,255,.97);border-bottom:1px solid #edf0f3;backdrop-filter:blur(12px)}
.vm-phone-heading{min-width:0}
.vm-phone-eyebrow{display:block;margin-bottom:4px;color:#e30613;font-size:9px;font-weight:850;letter-spacing:1.15px}
.vm-phone-panel-head strong{display:block;font-size:16px;line-height:1.2;letter-spacing:-.25px;color:#172033}
.vm-phone-panel-head small{display:block;margin-top:4px;color:#7b8492;font-size:11px;line-height:1.35}
.vm-phone-close{display:grid;place-items:center;flex:none;width:36px;height:36px;border:1px solid #e8ebef;border-radius:11px;background:#f7f8fa;color:#4b5563;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
.vm-phone-close svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.vm-phone-close:hover{background:#fff0f1;border-color:#f0c5c9;color:#e30613}
.vm-phone-status{display:flex;align-items:center;gap:11px;margin:13px 15px 0;padding:12px 13px;border:1px solid #f0e2c8;border-radius:13px;background:#fffaf1}
.vm-phone-status i{position:relative;width:9px;height:9px;border-radius:50%;background:#d69a28;box-shadow:0 0 0 4px rgba(214,154,40,.12);flex:none}
.vm-phone-status b{display:block;color:#344054;font-size:12px;font-weight:800;line-height:1.3}
.vm-phone-status small{display:block;margin-top:3px;color:#858b96;font-size:10px;line-height:1.4}
.vm-phone-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;padding:13px 15px 15px}
.vm-phone-action{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;min-width:0;min-height:91px;padding:12px 7px;border:1px solid #e8ebf0;border-radius:15px;background:#f9fafb;color:#263244;text-align:center;cursor:pointer;transition:background .15s,border-color .15s,transform .15s,box-shadow .15s}
.vm-phone-action:hover{background:#fff;border-color:#e8aeb4;box-shadow:0 5px 14px rgba(16,24,40,.06);transform:translateY(-1px)}
.vm-phone-action:focus-visible{outline:2px solid #e30613;outline-offset:2px}
.vm-act-icon{display:grid;place-items:center;width:37px;height:37px;border-radius:12px;background:#edf1f6;color:#344054}
.vm-act-icon svg{display:block;width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.vm-phone-action[data-phone-action="dial"]{border-color:#f2cbd0;background:#fff7f7}
.vm-phone-action[data-phone-action="dial"] .vm-act-icon{background:#e30613;color:#fff;box-shadow:0 4px 10px rgba(227,6,19,.18)}
.vm-phone-action b{font-size:11px;line-height:1.25;font-weight:800}
.vm-phone-section{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 18px 7px;border-top:1px solid #edf0f3;color:#7d8795;font-size:9px;font-weight:850;letter-spacing:.85px}
#vm-phone-notice-count{padding:3px 7px;border-radius:20px;background:#fff0f1;color:#bf111c;font-size:9px;letter-spacing:0}
.vm-phone-row{display:flex;align-items:center;gap:10px;padding:10px 17px;border-top:1px solid #f1f3f6;text-decoration:none;color:#20242c}
.vm-phone-row:hover{background:#fafbfc}
.vm-phone-row-main{min-width:0;flex:1}
.vm-phone-row b{display:block;font-size:11px;font-weight:750;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vm-phone-row small{display:block;margin-top:3px;color:#858c96;font-size:10px;line-height:1.35}
.vm-phone-dot{width:8px;height:8px;border-radius:50%;background:#c6cbd2;flex:none}
.vm-phone-dot.missed{background:#e30613}
.vm-phone-dot.active{background:#d99a25}
.vm-phone-empty{padding:11px 18px 14px;color:#8a929e;font-size:10px;line-height:1.5}
.vm-phone-notice{display:block;padding:10px 18px;border-top:1px solid #f0f2f5;text-decoration:none;color:inherit;transition:background .15s}
.vm-phone-notice:hover{background:#fafbfc}
.vm-phone-notice.unread{background:#fff8f8}
.vm-phone-notice b{display:block;color:#303b4b;font-size:11px;font-weight:750}
.vm-phone-notice span{display:block;margin-top:4px;color:#747e8b;font-size:10px;line-height:1.45}
@media(max-width:600px){#vm-phone-dock{right:14px;bottom:calc(14px + env(safe-area-inset-bottom))}#vm-phone-trigger{width:54px;height:54px}#vm-phone-trigger .vm-phone-symbol svg{width:25px;height:25px}#vm-phone-panel{right:0;bottom:66px;width:min(410px,calc(100vw - 28px));max-height:min(68dvh,590px);border-radius:20px}.vm-phone-panel-head{padding:15px 16px 13px}.vm-phone-status{margin:11px 12px 0;padding:11px}.vm-phone-actions{gap:7px;padding:11px 12px 13px}.vm-phone-action{min-height:86px;padding:10px 5px}.vm-phone-section{padding:11px 15px 7px}.vm-phone-row{padding:10px 14px}.vm-phone-empty{padding:10px 15px 12px}.vm-phone-notice{padding:10px 15px}}
@media(prefers-reduced-motion:reduce){#vm-phone-trigger,#vm-phone-panel,.vm-phone-action{transition:none;animation:none}}

/* VALMEX phone dock — compact, restrained CRM interface */
#vm-phone-dock{right:22px;bottom:22px}
#vm-phone-panel{
 width:min(390px,calc(100vw - 32px));
 max-height:min(520px,74dvh);
 border:1px solid #dfe3e8;
 border-radius:16px;
 box-shadow:0 18px 54px rgba(20,28,40,.18);
 background:#fff;
}
.vm-phone-panel-head{
 padding:15px 17px 13px;
 gap:12px;
 background:#fff;
 border-bottom:1px solid #e9edf1;
 backdrop-filter:none;
}
.vm-phone-eyebrow{margin-bottom:3px;font-size:9px;letter-spacing:1px;color:#a20c17}
.vm-phone-panel-head strong{font-size:16px;letter-spacing:-.35px;color:#202833}
.vm-phone-panel-head small{font-size:11px;color:#78818d}
.vm-phone-close{width:32px;height:32px;border-radius:8px;background:#fff;border-color:#e1e5ea}
.vm-phone-status{
 margin:12px 15px 0;
 padding:10px 11px;
 gap:10px;
 border:1px solid #e5e8ec;
 border-radius:10px;
 background:#f8f9fa;
}
.vm-phone-status i{width:8px;height:8px;box-shadow:none;background:#c58b22}
.vm-phone-status b{font-size:11px;color:#303946}
.vm-phone-status small{font-size:10px;color:#7e8792}
.vm-phone-actions{
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:0;
 padding:12px 15px 13px;
}
.vm-phone-action{
 min-height:64px;
 padding:8px 5px;
 gap:6px;
 border:0;
 border-right:1px solid #e9edf1;
 border-radius:0;
 background:#fff;
 color:#394352;
 box-shadow:none;
 transform:none;
}
.vm-phone-action:last-child{border-right:0}
.vm-phone-action:hover{background:#f8f9fa;border-color:#e9edf1;box-shadow:none;transform:none}
.vm-act-icon{width:29px;height:29px;border-radius:8px;background:#f0f2f5;color:#4b5563}
.vm-act-icon svg{width:16px;height:16px}
.vm-phone-action[data-phone-action="dial"]{background:#fff;border:0;color:#b80f1a}
.vm-phone-action[data-phone-action="dial"] .vm-act-icon{width:29px;height:29px;background:#e30613;color:#fff;box-shadow:none}
.vm-phone-action b{font-size:10px;font-weight:750}
.vm-phone-section{
 padding:10px 16px 6px;
 border-top:1px solid #e9edf1;
 color:#737d89;
 font-size:9px;
 letter-spacing:.75px;
}
#vm-phone-notice-count{background:#f1f3f5;color:#5d6672}
.vm-phone-row{padding:9px 16px;gap:9px}
.vm-phone-row b,.vm-phone-notice b{font-size:10px;color:#303946}
.vm-phone-row small,.vm-phone-notice span{font-size:10px;color:#7d8792}
.vm-phone-empty{padding:9px 16px 11px;font-size:10px;color:#858d97}
.vm-phone-notice{padding:9px 16px}
.vm-phone-notice.unread{background:#fafbfc;border-left:2px solid #e30613}
@media(max-width:600px){
 #vm-phone-dock{right:14px;bottom:calc(14px + env(safe-area-inset-bottom))}
 #vm-phone-trigger{width:52px;height:52px}
 #vm-phone-panel{
  right:0;bottom:63px;
  width:min(390px,calc(100vw - 28px));
  max-height:min(510px,70dvh);
  border-radius:15px;
 }
 .vm-phone-panel-head{padding:13px 14px 11px}
 .vm-phone-status{margin:10px 12px 0;padding:9px 10px}
 .vm-phone-actions{padding:10px 12px 11px}
 .vm-phone-action{min-height:59px;padding:6px 3px}
 .vm-phone-section{padding:9px 14px 5px}
 .vm-phone-row{padding:8px 14px}
 .vm-phone-empty{padding:8px 14px 10px}
 .vm-phone-notice{padding:8px 14px}
}

`;
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmtDate=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleString('ro-RO',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});};
  const safeTarget=value=>{
    try{
      const url=new URL(String(value||'phone/index.html'),window.location.href);
      if(url.origin!==window.location.origin||!url.pathname.toLowerCase().includes('/crm/'))return 'phone/index.html';
      const allowed=['phone/index.html','clienti.html','oferte.html','proiecte.html','sarcini.html','chat.html','lead-tracker.html','calculator-live.html'];
      const relative=url.pathname.toLowerCase().split('/crm/').pop();
      return allowed.includes(relative)?relative+url.search+url.hash:'phone/index.html';
    }catch(_){return 'phone/index.html';}
  };
  function mount(){
    if(document.getElementById('vm-phone-dock'))return;
    const style=document.createElement('style');style.id='vm-phone-dock-style';style.textContent=STYLE;document.head.appendChild(style);
    const dock=document.createElement('div');dock.id='vm-phone-dock';
    dock.innerHTML=`
      <section id="vm-phone-panel" hidden aria-label="Acțiuni Telefonie">
        <header class="vm-phone-panel-head">
          <div class="vm-phone-heading"><span class="vm-phone-eyebrow">CENTRALĂ TELEFONICĂ</span><strong>Telefonie VALMEX</strong><small>Apeluri și contacte într-un singur loc</small></div>
          <button type="button" class="vm-phone-close" aria-label="Închide panoul"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        </header>
        <div class="vm-phone-status"><i></i><div><b id="vm-phone-provider-state">Operator neconectat</b><small id="vm-phone-call-state">Apelarea reală va fi disponibilă după conectarea Moldcell</small></div></div>
        <div class="vm-phone-actions">
          <button type="button" class="vm-phone-action" data-phone-action="dial"><span class="vm-act-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h3l2 5-2.2 1.8a15 15 0 0 0 5.4 5.4L15 14l5 2v3a2 2 0 0 1-2.2 2A17.8 17.8 0 0 1 3 6.2 2 2 0 0 1 5 4Z"/></svg></span><b>Apelează</b></button>
          <button type="button" class="vm-phone-action" data-phone-action="calls"><span class="vm-act-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><b>Istoric apeluri</b></button>
          <button type="button" class="vm-phone-action" data-phone-action="contacts"><span class="vm-act-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M17 14c2.5.7 4 2.5 4.5 5"/></svg></span><b>Contacte</b></button>
        </div>
        <div class="vm-phone-section">APELURI RECENTE</div><div id="vm-phone-calls"><div class="vm-phone-empty">Istoricul apare după instalarea schemei telefoniei.</div></div>
        <div class="vm-phone-section">NOTIFICĂRI TELEFONICE <span id="vm-phone-notice-count"></span></div><div id="vm-phone-notices"><div class="vm-phone-empty">Se verifică notificările…</div></div>
      </section>
      <button type="button" id="vm-phone-trigger" aria-label="Deschide telefonia VALMEX" title="Telefonie" aria-expanded="false" aria-controls="vm-phone-panel">
        <span class="vm-phone-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h3l2 5-2.2 1.8a15 15 0 0 0 5.4 5.4L15 14l5 2v3a2 2 0 0 1-2.2 2A17.8 17.8 0 0 1 3 6.2 2 2 0 0 1 5 4Z"/></svg></span><span id="vm-phone-trigger-sub" hidden></span><span id="vm-phone-badge">0</span>
      </button>`;
    document.body.appendChild(dock);
    const panel=dock.querySelector('#vm-phone-panel'),trigger=dock.querySelector('#vm-phone-trigger');
    const close=()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false');};
    const openModule=action=>{const url=new URL('phone/index.html',window.location.href);if(action)url.searchParams.set('action',action);const a=document.createElement('a');a.href=url.href;a.style.display='none';document.body.appendChild(a);a.click();a.remove();close();};
    trigger.addEventListener('click',()=>{panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden));});
    dock.querySelector('.vm-phone-close').addEventListener('click',close);
    dock.querySelectorAll('[data-phone-action]').forEach(button=>button.addEventListener('click',()=>openModule(button.dataset.phoneAction)));
    document.addEventListener('click',e=>{if(!dock.contains(e.target)){close();}});
    dock.querySelector('#vm-phone-notices').addEventListener('click',async e=>{
      const item=e.target.closest('[data-notification-id]');if(!item)return;
      e.preventDefault();const db=window.VALMEX_DB,id=item.dataset.notificationId,url=item.getAttribute('href')||'phone/index.html';
      try{await db.from('crm_notifications').update({read_at:new Date().toISOString()}).eq('id',id);}catch(_){}
      const a=document.createElement('a');a.href=url;a.style.display='none';document.body.appendChild(a);a.click();a.remove();close();
    });
    boot().catch(error=>{console.info('Phone dashboard panel:',error?.message||error);});
  }
  async function boot(){
    const db=window.VALMEX_DB;if(!db)throw new Error('CRM database unavailable');
    const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user)return;
    const {data:profile,error:profileError}=await db.from('profiles').select('id,role,active').eq('id',user.id).maybeSingle();
    if(profileError||!profile||profile.active!==true)return;
    const admin=['admin','administrator'].includes(String(profile.role).toLowerCase());
    if(!admin){const {data:perms,error}=await db.from('employee_permissions').select('permission_key').eq('employee_id',user.id).eq('granted',true);if(error||!(perms||[]).some(x=>x.permission_key==='phone.access'))return;}
    const notices=document.getElementById('vm-phone-notices'),callsHost=document.getElementById('vm-phone-calls');
    const badge=document.getElementById('vm-phone-badge'),sub=document.getElementById('vm-phone-trigger-sub');
    const renderNotices=rows=>{
      const unread=rows.filter(x=>!x.read_at).length;badge.textContent=unread>99?'99+':String(unread);badge.classList.toggle('show',unread>0);const count=document.getElementById('vm-phone-notice-count');if(count)count.textContent=unread?unread+' noi':'';
      if(sub)sub.textContent=unread?unread+' notificări noi':'Deschide panoul telefonic';
      notices.innerHTML=rows.length?rows.slice(0,8).map(row=>'<a class="vm-phone-notice '+(!row.read_at?'unread':'')+'" href="'+esc(safeTarget(row.target_url))+'" data-notification-id="'+esc(row.id)+'"><b>'+esc(row.title||'Notificare telefonică')+'</b><span>'+esc(row.body||'')+' · '+esc(fmtDate(row.created_at))+'</span></a>').join(''):'<div class="vm-phone-empty">Nu există notificări telefonice.</div>';
    };
    const refreshNotices=async()=>{const {data,error}=await db.from('crm_notifications').select('id,title,body,created_at,read_at,target_url').eq('recipient_id',user.id).eq('event_type','phone').order('created_at',{ascending:false}).limit(8);if(error)throw error;renderNotices(data||[]);};
    const refreshCalls=async()=>{
      const {data,error}=await db.from('phone_calls').select('id,direction,from_number,to_number,status,started_at,duration_seconds').order('started_at',{ascending:false}).limit(5);
      if(error){callsHost.innerHTML='<div class="vm-phone-empty">Istoricul CRM va apărea după instalarea schemei telefoniei.</div>';return;}
      callsHost.innerHTML=(data||[]).length?(data||[]).map(call=>{
        const number=call.direction==='incoming'?call.from_number:call.to_number;
        const label=call.direction==='incoming'?'Apel primit':'Apel efectuat';
        const missed=call.status==='missed';
        return '<div class="vm-phone-row"><i class="vm-phone-dot '+(missed?'missed':(['ringing','active'].includes(call.status)?'active':'') )+'"></i><span class="vm-phone-row-main"><b>'+esc(number||label)+'</b><small>'+label+' · '+esc(call.status||'—')+' · '+esc(fmtDate(call.started_at))+'</small></span></div>';
      }).join(''):'<div class="vm-phone-empty">Nu există apeluri înregistrate.</div>';
    };
    await Promise.all([refreshNotices(),refreshCalls()]);
    db.channel('valmex-phone-notifications-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+user.id},payload=>{if(payload.new?.event_type==='phone'||payload.old?.event_type==='phone')refreshNotices().catch(()=>{});}).subscribe();
    db.channel('valmex-phone-dock-calls-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'phone_calls'},()=>refreshCalls().catch(()=>{})).subscribe();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();