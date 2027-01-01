(function (w, d) {
  'use strict';
  // Shared close-button hover motion; loaded once and isolated from modal logic.
  (function ensureCloseMotion(){
    if(d.querySelector('script[data-vmx-close-motion]'))return;
    const current=d.currentScript&&d.currentScript.src;
    const base=current?new URL('.',current).href:new URL('components/',d.baseURI).href;
    const script=d.createElement('script');
    script.src=base+'modal-close-motion.js?v=20261225-unified-x2';
    script.dataset.vmxCloseMotion='1';
    script.defer=true;
    d.head.appendChild(script);
  })();
  const style = `
  :root{--vm-red:#e30613;--vm-ink:#171717;--vm-muted:#747474;--vm-line:#e8e8e8;--vm-bg:#f4f5f7;--vm-white:#fff}
  *{box-sizing:border-box}body{margin:0;background:var(--vm-bg);color:#202020;font:14px Inter,Arial,sans-serif}a{color:inherit;text-decoration:none}button{font:inherit;cursor:pointer}
  .vm-app{min-height:100vh;display:grid;grid-template-columns:264px minmax(0,1fr)}.vm-side{background:linear-gradient(180deg,#171a22,#11141a);color:#fff;padding:20px 14px;display:flex;flex-direction:column;gap:16px;min-height:100vh;position:sticky;top:0;height:100vh;overflow:auto;box-shadow:8px 0 30px #1112}
  .vm-brand{font-size:25px;font-weight:900;letter-spacing:-1.5px;padding:5px 10px 15px;border-bottom:1px solid #383838}.vm-brand span{color:var(--vm-red)}.vm-brand small{display:block;font-size:9px;letter-spacing:1.7px;color:#999;margin-top:4px}
  .vm-navgroup{display:grid;gap:3px}.vm-navtitle{font-size:9px;letter-spacing:1.4px;color:#888;padding:9px 10px 5px;text-transform:uppercase}.vm-nav a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;color:#c9c9c9;font-size:12px}.vm-nav a:hover,.vm-nav a.active{background:#2c2c2c;color:#fff}.vm-nav a.active{box-shadow:inset 3px 0 var(--vm-red)}.vm-nav a .vm-ico{width:29px;height:29px;border-radius:8px;background:#ffffff12;display:grid;place-items:center;flex:none}.vm-nav a .vm-ico svg{width:17px;height:17px;display:block}.vm-nav a.active .vm-ico{background:var(--vm-red);color:#fff}.vm-sidefoot{margin-top:auto;border-top:1px solid #383838;padding:14px 10px;color:#999;font-size:10px;line-height:1.6}
  .vm-main{min-width:0}.vm-top{height:66px;background:#fff;border-bottom:1px solid var(--vm-line);display:flex;align-items:center;justify-content:space-between;padding:0 26px;position:sticky;top:0;z-index:5}.vm-topleft,.vm-user{display:flex;align-items:center;gap:12px}.vm-menu{display:none;border:0;background:none;font-size:22px}.vm-crumb{font-size:11px;color:#888}.vm-user strong{display:block;font-size:12px}.vm-user small{color:#888;font-size:10px}.vm-avatar{width:32px;height:32px;border-radius:50%;background:#222;color:white;display:grid;place-items:center;font-weight:bold}
  .vm-content{max-width:1320px;margin:auto;padding:28px}.vm-head{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:20px}.vm-eyebrow{font-size:10px;letter-spacing:1.5px;color:var(--vm-red);font-weight:800;margin-bottom:7px}.vm-head h1{font-size:26px;margin:0 0 6px;letter-spacing:-.5px}.vm-sub{margin:0;color:var(--vm-muted);font-size:12px;line-height:1.5}.vm-status{font-size:10px;font-weight:700;padding:6px 10px;border-radius:20px;background:#fff4df;color:#946200;white-space:nowrap}
  .vm-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.vm-card{background:#fff;border:1px solid var(--vm-line);border-radius:11px;padding:16px}.vm-card h2{font-size:13px;margin:0 0 7px}.vm-card p{font-size:11px;color:#777;line-height:1.5;margin:0}.vm-empty{background:#fff;border:1px dashed #d9d9d9;border-radius:11px;padding:35px 20px;text-align:center;margin-top:14px}.vm-empty strong{display:block;font-size:14px;margin-bottom:8px}.vm-empty p{max-width:560px;margin:0 auto;color:#777;font-size:12px;line-height:1.6}
  .vm-actions{display:flex;gap:8px;flex-wrap:wrap}.vm-btn{border:0;border-radius:7px;padding:10px 13px;background:#222;color:#fff;font-size:11px;font-weight:700}.vm-btn.secondary{background:#fff;color:#222;border:1px solid var(--vm-line)}.vm-footer-note{font-size:10px;color:#888;margin-top:20px;line-height:1.5}
  @media(max-width:1100px){.vm-app{grid-template-columns:220px minmax(0,1fr)}.vm-side{padding:16px 11px}.vm-content{padding:22px}.vm-grid{gap:10px}.vm-card{padding:14px}}
  @media(max-width:1024px){.vm-app{grid-template-columns:1fr}.vm-side{position:fixed;z-index:20;left:0;top:0;bottom:0;width:min(280px,85vw);transform:translateX(-105%);transition:transform .22s;box-shadow:none}.vm-side.open{transform:translateX(0);box-shadow:12px 0 35px #0003}.vm-menu{display:block;border:1px solid #e8e8e8;border-radius:9px;background:#fff;width:40px;height:40px;color:#222}.vm-top{padding:0 15px;height:58px}.vm-content{padding:18px 15px}.vm-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.vm-shade{display:none;position:fixed;inset:0;background:#1118;z-index:19}.vm-shade.on{display:block}}
  @media(max-width:560px){.vm-grid{grid-template-columns:1fr}.vm-head{flex-direction:column}.vm-head h1{font-size:23px}.vm-user small{display:none}.vm-user{gap:8px}.vm-user strong{font-size:11px}.vm-avatar{width:30px;height:30px}.vm-content{padding:15px 12px}.vm-top{height:54px}.vm-crumb{font-size:10px}}
  `;
  function addStyle(){if(!d.getElementById('valmex-shell-style')){const s=d.createElement('style');s.id='valmex-shell-style';s.textContent=style;d.head.appendChild(s)}if(!d.getElementById('crm-sidebar-theme')){const link=d.createElement('link');link.id='crm-sidebar-theme';link.rel='stylesheet';link.href='components/sidebar-theme.css?v=20261202-icons2';d.head.appendChild(link)}}

  function iconSvg(key){return typeof w.VALMEX_ICON_SVG==='function'?w.VALMEX_ICON_SVG(key):'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>'}
  function navHtml(active, profile){
    const dashboardModule=(w.VALMEX_MODULES||[]).find(m=>m.id==='dashboard');
    const dashboard='<div class="vm-navgroup"><div class="vm-navtitle">General</div><a class="'+(active==='dashboard'?'active':'')+'" href="'+(dashboardModule?dashboardModule.href:'dashboard.html')+'"><span class="vm-ico">'+iconSvg("dashboard")+'</span>'+(dashboardModule?dashboardModule.title:'Dashboard')+'</a></div>';
    const groups=[...new Set((w.VALMEX_MODULES||[]).map(m=>m.group).filter(Boolean))];
    return dashboard+groups.map(group=>{const items=(w.VALMEX_MODULES||[]).filter(m=>m.id!=='dashboard'&&m.group===group&&w.VALMEX_PERMISSIONS.canSeeModule(m.id==='employees'?'employees':m.id,profile));if(!items.length)return '';return `<div class="vm-navgroup"><div class="vm-navtitle">${group}</div>${items.map(m=>`<a class="${m.id===active?'active':''}" href="${m.href}"><span class="vm-ico">${iconSvg(m.id)}</span>${m.title}</a>`).join('')}</div>`}).join('');
  }
  function ensureSharedControls(){
    if(!d.getElementById('vmx-shared-ui-css')){
      const link=d.createElement('link');link.id='vmx-shared-ui-css';link.rel='stylesheet';link.href='ui-components.css?v=20261206-4';d.head.appendChild(link);
    }
    if(!d.getElementById('vmx-shared-action-icons')){
      const script=d.createElement('script');script.id='vmx-shared-action-icons';script.src='action-icons.js?v=20261206-5';script.defer=true;d.head.appendChild(script);
    }
  }
  async function mount(config){
    addStyle();ensureSharedControls();const root=d.getElementById('valmexApp');if(!root)return;
    try{
      const ctx=await w.VALMEX_AUTH.requireSession();if(!ctx)return;
      const {profile,session}=ctx;
      if(!d.getElementById('vmx-internal-toast-script')){const ts=d.createElement('script');ts.id='vmx-internal-toast-script';ts.src='components/internal-toast-feed.js';d.head.appendChild(ts);}
      const canAccessModule=w.VALMEX_PERMISSIONS.canSeeModule(config.id,profile);
      const moduleBody=canAccessModule
        ? '<div class="vm-head"><div><div class="vm-eyebrow">'+escapeHtml(config.group||'VALMEX MODULE')+'</div><h1>'+escapeHtml(config.title)+'</h1><p class="vm-sub">'+escapeHtml(config.description||'')+'</p></div></div>'
          +(config.contentHtml||('<div class="vm-grid">'+(config.sections||[]).map(s=>'<section class="vm-card"><h2>'+escapeHtml(s.title)+'</h2><p>'+escapeHtml(s.description)+'</p></section>').join('')+'</div>'
          +'<section class="vm-empty"><strong>'+escapeHtml(config.emptyTitle||'Spațiul modulului este pregătit')+'</strong><p>'+escapeHtml(config.emptyText||'Interfața și navigarea sunt create. Conectarea operațională la tabelele și regulile existente se face etapizat, fără a modifica datele sau formulele deja folosite.')+'</p></section>'))
          +(config.id==='video-studio'?'':'<p class="vm-footer-note">Acest ecran reprezintă structura modulului. Nu execută operațiuni asupra bazei de date și nu modifică înregistrări. Accesul real la date va fi impus în Supabase prin RLS și funcții securizate.</p>')
        : '<div style="max-width:760px;margin:40px auto;padding:24px;border:1px solid #e8e8e8;border-radius:12px;background:#fff;color:#222"><h2 style="margin-top:0">Acces restricționat</h2><p>Contul nu are permisiunea necesară pentru acest modul. Celelalte module autorizate rămân disponibile în meniul din stânga.</p></div>';
      root.innerHTML=`<div class="vm-shade" id="vmShade"></div><div class="vm-app"><aside class="vm-side" id="vmSidebar"><div class="vm-brand">VAL<span>MEX</span><small>BUSINESS SYSTEM</small></div><nav class="vm-nav">${navHtml(config.id,profile)}</nav><div class="vm-sidefoot"><div class="sidebar-actions"><a class="sidebar-website" href="../index.html" target="_blank" rel="noopener">Website VALMEX ↗</a><button class="sidebar-signout" id="vmLogout" type="button">Deconectare</button></div><div class="sidebar-meta">VALMEX.md · Business Management System<br>Cont autentificat</div></div></aside><main class="vm-main"><header class="vm-top"><div class="vm-topleft"><button class="vm-menu" id="vmMenu" aria-label="Deschide meniul">☰</button><div class="vm-crumb">VALMEX / ${config.title}</div></div><div class="vm-user"><div><strong>${escapeHtml(profile.full_name||session.user.email||'Utilizator')}</strong><small>${escapeHtml(profile.role||'Utilizator')}</small></div><div class="vm-avatar">${escapeHtml((profile.full_name||'V').trim().slice(0,1).toUpperCase())}</div></div></header><div class="vm-content">${moduleBody}</div></main></div>`;
      if(profile.avatar_path){w.VALMEX_DB.storage.from('valmex-profile-photos').createSignedUrl(profile.avatar_path,3600).then(({data,error})=>{if(!error&&data&&data.signedUrl){const av=d.querySelector('.vm-user .vm-avatar');if(av)av.innerHTML='<img alt="Fotografie de profil" src="'+data.signedUrl+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';}}).catch(()=>{});}
      if(canAccessModule&&config.id==='video-studio'){
        const cssId='valmex-video-studio-embedded-css';
        if(!d.getElementById(cssId)){
          const link=d.createElement('link');link.id=cssId;link.rel='stylesheet';link.href='video-studio/assets/app.css?v=20261226-more-menu3';d.head.appendChild(link);
        }
        if(!d.getElementById('valmex-video-studio-embedded-js')){
          await new Promise((resolve,reject)=>{
            const script=d.createElement('script');script.id='valmex-video-studio-embedded-js';script.src='video-studio/assets/app.js?v=20261226-more-menu3';script.onload=resolve;script.onerror=()=>reject(new Error('Nu s-au putut încărca instrumentele Video Studio.'));d.body.appendChild(script);
          });
        }else if(w.VALMEX_VIDEO_STUDIO_EMBEDDED&&typeof w.VALMEX_VIDEO_STUDIO_EMBEDDED.mount==='function'){
          await w.VALMEX_VIDEO_STUDIO_EMBEDDED.mount();
        }
      }
      ensurePushScript();
      async function refreshShellBadges(){try{const db=w.VALMEX_DB;if(!db)return;const {data:{user}}=await db.auth.getUser();if(!user?.id)return;const countFor=async(types)=>{const {count,error}=await db.from('crm_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',user.id).is('read_at',null).in('event_type',types);return error?null:(count||0)};const countUnreadChatMessages=async()=>{try{const {data:{session}}=await db.auth.getSession();if(!session?.access_token)return null;const response=await fetch('https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-chat-api',{method:'POST',headers:{'Content-Type':'application/json','apikey':'sb_publishable_xbF3ggFeZ475werOTmFWvA_Ho_cxYov','Authorization':'Bearer '+session.access_token},body:JSON.stringify({action:'staff_inbox',status:''})});if(!response.ok)return null;const payload=await response.json();if(payload.error)return null;return (payload.conversations||[]).reduce((sum,item)=>sum+Math.max(0,Number(item.staff_unread_count)||0),0)}catch(_){return null}};const [{count:forms,error:fe},{count:leads,error:le}]=await Promise.all([db.from('lead_events').select('id',{count:'exact',head:true}).in('source',['website_form','contact_form']).eq('status','nou'),db.from('lead_events').select('id',{count:'exact',head:true}).eq('status','nou')]);const counts={'chat.html':await countUnreadChatMessages(),'oferte.html':await countFor(['offer','followup']),'formulare.html':fe?null:(forms||0),'lead-tracker.html':le?null:(leads||0)};Object.entries(counts).forEach(([href,count])=>{const a=root.querySelector('.vm-side a[href="'+href+'"]');if(!a||count===null)return;let b=a.querySelector('.vmx-shell-badge');if(!b){b=d.createElement('span');b.className='vmx-shell-badge';b.style.cssText='margin-left:auto;background:#e30613;color:#fff;border-radius:20px;padding:3px 7px;font-size:10px;font-weight:800';a.appendChild(b)}b.textContent=count||'';b.hidden=!count;});}catch(e){console.warn('Shell badges refresh failed',e)}}refreshShellBadges();if(w.__vmxShellBadgeChannel&&w.VALMEX_DB)w.VALMEX_DB.removeChannel(w.__vmxShellBadgeChannel);(async()=>{const db=w.VALMEX_DB;if(!db)return;const {data:{user}}=await db.auth.getUser();if(!user?.id)return;const ch=db.channel('shell-badges-'+user.id);ch.on('postgres_changes',{event:'*',schema:'public',table:'crm_notifications',filter:'recipient_id=eq.'+user.id},refreshShellBadges).on('postgres_changes',{event:'*',schema:'public',table:'lead_events'},refreshShellBadges);w.__vmxShellBadgeChannel=ch.subscribe(status=>{w.__VMX_SHELL_BADGE_STATUS=status;if(status==='SUBSCRIBED')refreshShellBadges()});})();
      const side=d.getElementById("vmSidebar"),shade=d.getElementById("vmShade");function closeNav(){side.classList.remove("open");shade.classList.remove("on")}d.getElementById("vmMenu").addEventListener("click",()=>{side.classList.toggle("open");shade.classList.toggle("on")});shade.addEventListener("click",closeNav);side.querySelectorAll("a").forEach(a=>a.addEventListener("click",closeNav));d.addEventListener("keydown",e=>{if(e.key==="Escape")closeNav()});
      d.getElementById('vmLogout').addEventListener('click',()=>w.VALMEX_AUTH.signOut());
      
      if(canAccessModule&&config.id==='personal-settings' && w.VALMEX_PERSONAL_SETTINGS){
        await w.VALMEX_PERSONAL_SETTINGS.mount(ctx);
      }
      if(canAccessModule&&config.id==='finance' && w.VALMEX_FINANCE){
        await w.VALMEX_FINANCE.mount(d.querySelector('.vm-content'),ctx);
      }
      if(canAccessModule&&config.id==='materials' && w.VALMEX_MATERIAL_CATALOG){
        await w.VALMEX_MATERIAL_CATALOG.mount(d.querySelector('.vm-content'),ctx);
      }
      if(canAccessModule&&config.id==='audit' && w.VALMEX_AUDIT_MODULE){
        await w.VALMEX_AUDIT_MODULE.mount(ctx);
      }
      if(canAccessModule&&config.id==='voucher'){
        if(!w.VALMEX_VOUCHER_MODULE){
          await new Promise((resolve,reject)=>{
            const script=d.createElement('script');
            script.src='components/voucher-module.js?v=20270102-voucher2';
            script.onload=resolve;
            script.onerror=()=>reject(new Error('Nu s-a putut încărca registrul Voucher.'));
            d.body.appendChild(script);
          });
        }
        if(w.VALMEX_VOUCHER_MODULE&&typeof w.VALMEX_VOUCHER_MODULE.mount==='function'){
          await w.VALMEX_VOUCHER_MODULE.mount(ctx);
        }else throw new Error('Modulul Voucher nu este inițializat.');
      }
    }catch(e){root.innerHTML=`<div style="padding:30px;color:#a00">Nu s-a putut încărca modulul: ${escapeHtml(e.message||e)}</div>`}
  }
  function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  
function ensurePushScript(){if(d.querySelector('script[data-valmex-push-init]'))return;const s=d.createElement('script');s.src='onesignal-auth.js?v=20261130-push1';s.dataset.valmexPushInit='1';s.defer=true;d.head.appendChild(s);const c=d.createElement('script');c.src='fcm-config.js?v=20261130-fcm2';c.onload=()=>{const f=d.createElement('script');f.src='fcm-register.js?v=20261202-settings';f.defer=true;d.head.appendChild(f)};d.head.appendChild(c);}
w.VALMEX_APP_SHELL=Object.freeze({mount});
})(window,document);
