/* VALMEX CRM — persistent dashboard telephony panel.
 * UI and read-only CRM integration only. No PBX calls are initiated here.
 */
(function () {
  'use strict';
  const STYLE = `
#vm-phone-dock{position:fixed;right:22px;bottom:22px;z-index:2147482000;font:13px Inter,Arial,sans-serif;color:#20242c}
#vm-phone-trigger{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 16px;border:0;border-radius:16px;background:#17191d;color:#fff;box-shadow:0 10px 32px #10182835;cursor:pointer}
#vm-phone-trigger .vm-phone-symbol{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:#e30613;font-size:18px}
#vm-phone-trigger strong{font-size:12px;letter-spacing:.1px}#vm-phone-trigger small{display:block;margin-top:3px;color:#bfc3ca;font-size:10px}
#vm-phone-badge{display:none;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 5px;border-radius:20px;background:#e30613;color:white;font-size:10px;font-weight:800}#vm-phone-badge.show{display:inline-flex}
#vm-phone-panel{position:absolute;right:0;bottom:62px;width:min(370px,calc(100vw - 24px));max-height:min(590px,76dvh);overflow:auto;background:#fff;border:1px solid #e8eaee;border-radius:16px;box-shadow:0 18px 55px #10182825}
#vm-phone-panel[hidden]{display:none}.vm-phone-panel-head{display:flex;justify-content:space-between;align-items:center;padding:15px 16px;border-bottom:1px solid #edf0f3}
.vm-phone-panel-head strong{font-size:14px}.vm-phone-close{width:30px;height:30px;border:0;border-radius:8px;background:#f3f4f6;font-size:20px;cursor:pointer}
.vm-phone-status{display:flex;align-items:center;gap:9px;padding:13px 16px;background:#fafbfc;border-bottom:1px solid #edf0f3}
.vm-phone-status i{width:8px;height:8px;border-radius:50%;background:#d99a25;flex:none}.vm-phone-status b{display:block;font-size:11px}.vm-phone-status small{display:block;color:#8b929d;font-size:10px;margin-top:3px}
.vm-phone-open{display:block;width:calc(100% - 28px);margin:13px 14px;padding:11px;border:0;border-radius:9px;background:#e30613;color:#fff;font-weight:750;cursor:pointer}
.vm-phone-section{padding:12px 16px 7px;font-size:10px;font-weight:800;color:#9299a4;letter-spacing:.7px;border-top:1px solid #f0f1f3}
.vm-phone-row{display:flex;align-items:center;gap:10px;padding:10px 15px;border-top:1px solid #f2f3f5;text-decoration:none;color:#20242c}
.vm-phone-row:hover{background:#fafbfc}.vm-phone-row-main{min-width:0;flex:1}.vm-phone-row b{display:block;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vm-phone-row small{display:block;color:#858c96;font-size:10px;margin-top:4px}
.vm-phone-dot{width:8px;height:8px;border-radius:50%;background:#c6cbd2;flex:none}.vm-phone-dot.missed{background:#e30613}.vm-phone-dot.active{background:#d99a25}
.vm-phone-empty{padding:13px 16px;color:#9299a4;font-size:11px;line-height:1.5}
.vm-phone-notice{display:block;padding:11px 16px;border-top:1px solid #f0f1f3;text-decoration:none;color:inherit}.vm-phone-notice:hover{background:#fafbfc}.vm-phone-notice.unread{background:#fff8f8}
.vm-phone-notice b{display:block;font-size:11px}.vm-phone-notice span{display:block;margin-top:4px;color:#747c87;font-size:10px;line-height:1.4}
@media(max-width:600px){#vm-phone-dock{right:12px;bottom:calc(14px + env(safe-area-inset-bottom))}#vm-phone-trigger{min-height:48px;padding:0 12px;border-radius:14px}#vm-phone-trigger .vm-phone-symbol{width:30px;height:30px}}
@media(prefers-reduced-motion:reduce){#vm-phone-trigger{transition:none}}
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
      <section id="vm-phone-panel" hidden aria-label="Panou Telefonie">
        <header class="vm-phone-panel-head"><strong>Telefonie VALMEX</strong><button type="button" class="vm-phone-close" aria-label="Închide">×</button></header>
        <div class="vm-phone-status"><i></i><div><b id="vm-phone-provider-state">Operator neconectat</b><small id="vm-phone-call-state">Conectorul Moldcell urmează să fie configurat</small></div></div>
        <button type="button" class="vm-phone-open">Deschide modulul Telefonie</button>
        <div class="vm-phone-section">APELURI RECENTE</div><div id="vm-phone-calls"><div class="vm-phone-empty">Istoricul apare după instalarea schemei telefoniei.</div></div>
        <div class="vm-phone-section">NOTIFICĂRI TELEFONICE</div><div id="vm-phone-notices"><div class="vm-phone-empty">Se verifică notificările…</div></div>
      </section>
      <button type="button" id="vm-phone-trigger" aria-expanded="false" aria-controls="vm-phone-panel">
        <span class="vm-phone-symbol" aria-hidden="true">☎</span><span><strong>Telefonie</strong><small id="vm-phone-trigger-sub">Operator neconectat</small></span><span id="vm-phone-badge">0</span>
      </button>`;
    document.body.appendChild(dock);
    const panel=dock.querySelector('#vm-phone-panel'),trigger=dock.querySelector('#vm-phone-trigger');
    const close=()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false');};
    const openModule=()=>{const a=document.createElement('a');a.href=new URL('phone/index.html',window.location.href).href;a.style.display='none';document.body.appendChild(a);a.click();a.remove();close();};
    trigger.addEventListener('click',()=>{panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden));});
    dock.querySelector('.vm-phone-close').addEventListener('click',close);
    dock.querySelector('.vm-phone-open').addEventListener('click',openModule);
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
      const unread=rows.filter(x=>!x.read_at).length;badge.textContent=unread>99?'99+':String(unread);badge.classList.toggle('show',unread>0);
      sub.textContent=unread?unread+' notificări noi':'Deschide panoul telefonic';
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