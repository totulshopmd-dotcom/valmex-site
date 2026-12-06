/* Persistent VALMEX CRM phone shortcut + personal phone notifications.
 * Rendered in dashboard shell so it remains visible while CRM modules open in the iframe.
 * Real call controls remain disabled until an official provider adapter is configured.
 */
(function () {
  'use strict';
  const STYLE = `
#vm-phone-dock{position:fixed;right:22px;bottom:22px;z-index:2147482000;font:13px Inter,Arial,sans-serif;color:#20242c}
#vm-phone-trigger{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 16px;border:0;border-radius:16px;background:#17191d;color:#fff;box-shadow:0 10px 32px #10182835;cursor:pointer}
#vm-phone-trigger .vm-phone-symbol{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:#e30613;font-size:18px}
#vm-phone-trigger strong{font-size:12px;letter-spacing:.1px}
#vm-phone-trigger small{display:block;margin-top:3px;color:#bfc3ca;font-size:10px}
#vm-phone-badge{display:none;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 5px;border-radius:20px;background:#e30613;color:white;font-size:10px;font-weight:800}
#vm-phone-badge.show{display:inline-flex}
#vm-phone-panel{position:absolute;right:0;bottom:62px;width:min(350px,calc(100vw - 24px));max-height:min(470px,70dvh);overflow:auto;background:#fff;border:1px solid #e8eaee;border-radius:15px;box-shadow:0 18px 55px #10182825}
#vm-phone-panel[hidden]{display:none}
.vm-phone-panel-head{display:flex;justify-content:space-between;align-items:center;padding:15px 16px;border-bottom:1px solid #edf0f3}
.vm-phone-panel-head strong{font-size:14px}
.vm-phone-close{width:30px;height:30px;border:0;border-radius:8px;background:#f3f4f6;font-size:20px;cursor:pointer}
.vm-phone-status{display:flex;align-items:center;gap:9px;padding:13px 16px;background:#fafbfc;border-bottom:1px solid #edf0f3}
.vm-phone-status i{width:8px;height:8px;border-radius:50%;background:#d99a25;flex:none}
.vm-phone-status b{display:block;font-size:11px}
.vm-phone-status small{display:block;color:#8b929d;font-size:10px;margin-top:3px}
.vm-phone-open{display:block;width:calc(100% - 28px);margin:13px 14px;padding:11px;border:0;border-radius:9px;background:#e30613;color:#fff;font-weight:750;cursor:pointer}
.vm-phone-section{padding:5px 16px 8px;font-size:10px;font-weight:800;color:#9299a4;letter-spacing:.7px}
.vm-phone-notice{padding:11px 16px;border-top:1px solid #f0f1f3}
.vm-phone-notice b{display:block;font-size:11px}
.vm-phone-notice span{display:block;margin-top:4px;color:#747c87;font-size:10px;line-height:1.4}
.vm-phone-empty{padding:16px;color:#9299a4;font-size:11px}
@media(max-width:600px){#vm-phone-dock{right:12px;bottom:calc(14px + env(safe-area-inset-bottom))}#vm-phone-trigger{min-height:48px;padding:0 12px;border-radius:14px}#vm-phone-trigger .vm-phone-symbol{width:30px;height:30px}}
`;
  function mount() {
    if (document.getElementById('vm-phone-dock')) return;
    const style=document.createElement('style');style.id='vm-phone-dock-style';style.textContent=STYLE;document.head.appendChild(style);
    const dock=document.createElement('div');dock.id='vm-phone-dock';
    dock.innerHTML=`
      <section id="vm-phone-panel" hidden aria-label="Telefonie și notificări">
        <header class="vm-phone-panel-head"><strong>Telefonie VALMEX</strong><button type="button" class="vm-phone-close" aria-label="Închide">×</button></header>
        <div class="vm-phone-status"><i></i><div><b id="vm-phone-provider-state">Operator neconectat</b><small id="vm-phone-call-state">Integrarea Moldcell nu este activată</small></div></div>
        <button type="button" class="vm-phone-open">Deschide modulul Telefonie</button>
        <div class="vm-phone-section">NOTIFICĂRI TELEFONICE</div>
        <div id="vm-phone-notices"><div class="vm-phone-empty">Se verifică notificările…</div></div>
      </section>
      <button type="button" id="vm-phone-trigger" aria-expanded="false">
        <span class="vm-phone-symbol" aria-hidden="true">☎</span>
        <span><strong>Telefonie</strong><small id="vm-phone-trigger-sub">Operator neconectat</small></span>
        <span id="vm-phone-badge">0</span>
      </button>`;
    document.body.appendChild(dock);
    const panel=dock.querySelector('#vm-phone-panel'),trigger=dock.querySelector('#vm-phone-trigger');
    const openModule=()=>{const a=document.createElement('a');a.href=new URL('phone/index.html',window.location.href).href;a.style.display='none';document.body.appendChild(a);a.click();a.remove();panel.hidden=true;trigger.setAttribute('aria-expanded','false');};
    trigger.addEventListener('click',()=>{panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden));});
    dock.querySelector('.vm-phone-close').addEventListener('click',()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false');});
    dock.querySelector('.vm-phone-open').addEventListener('click',openModule);
    document.addEventListener('click',e=>{if(!dock.contains(e.target)){panel.hidden=true;trigger.setAttribute('aria-expanded','false');}});
    boot().catch(error=>{console.info('Phone dock not initialized:',error?.message||error);dock.querySelector('#vm-phone-notices').innerHTML='<div class="vm-phone-empty">Notificările telefonice vor apărea după activarea bazei telefonice.</div>';});
  }
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  async function boot(){
    const db=window.VALMEX_DB;if(!db)throw new Error('CRM database unavailable');
    const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user)return;
    const {data:profile,error:profileError}=await db.from('profiles').select('id,role,active').eq('id',user.id).maybeSingle();
    if(profileError||!profile||profile.active!==true)return;
    const admin=['admin','administrator'].includes(String(profile.role).toLowerCase());
    if(!admin){
      const {data:perms,error}=await db.from('employee_permissions').select('permission_key').eq('employee_id',user.id).eq('granted',true);
      if(error||!(perms||[]).some(x=>x.permission_key==='phone.access'))return;
    }
    const notices=document.getElementById('vm-phone-notices');
    const badge=document.getElementById('vm-phone-badge');
    const sub=document.getElementById('vm-phone-trigger-sub');
    const render=rows=>{
      const unread=rows.filter(x=>!x.read_at).length;
      badge.textContent=unread>99?'99+':String(unread);badge.classList.toggle('show',unread>0);
      sub.textContent=unread?unread+' notificări noi':'Operator neconectat';
      notices.innerHTML=rows.length?rows.slice(0,8).map(row=>'<article class="vm-phone-notice"><b>'+esc(row.title)+'</b><span>'+esc(row.body||'')+' · '+esc(new Date(row.created_at).toLocaleString('ro-RO'))+'</span></article>').join(''):'<div class="vm-phone-empty">Nu există notificări telefonice.</div>';
    };
    const {data:initial,error}=await db.from('crm_notifications').select('id,title,body,created_at,read_at,target_url').eq('recipient_id',user.id).eq('event_type','phone').order('created_at',{ascending:false}).limit(8);
    if(error)throw error;render(initial||[]);
    db.channel('valmex-phone-notifications-'+user.id)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+user.id},payload=>{
        if(payload.new?.event_type!=='phone')return;
        db.from('crm_notifications').select('id,title,body,created_at,read_at,target_url').eq('recipient_id',user.id).eq('event_type','phone').order('created_at',{ascending:false}).limit(8).then(({data})=>render(data||[]));
      }).subscribe();
    db.channel('valmex-phone-dock-calls-'+user.id)
      .on('postgres_changes',{event:'*',schema:'public',table:'phone_calls'},()=>{
        document.getElementById('vm-phone-call-state').textContent='Există actualizări în registrul apelurilor';
      }).subscribe();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
