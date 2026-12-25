/* VALMEX CRM — centralized persistent navigation (legacy-page adapter). */
(function(w,d){
'use strict';
if(w.self!==w.top||new URLSearchParams(w.location.search).get('popup')==='1')return;
if(d.getElementById('vm-globalbar')||location.pathname.split('/').pop()==='dashboard.html'||d.getElementById('valmexApp'))return;
// Shared CRM close-button hover motion. Does not alter close handlers.
(function ensureCloseMotion(){
 if(d.querySelector('script[data-vmx-close-motion]'))return;
 const current=d.currentScript&&d.currentScript.src;
 const base=current?new URL('.',current).href:new URL('components/',d.baseURI).href;
 const script=d.createElement('script');
 script.src=base+'modal-close-motion.js?v=20261225-unified-x1';
 script.dataset.vmxCloseMotion='1';
 script.defer=true;
 d.head.appendChild(script);
})();
function load(src){return new Promise((resolve,reject)=>{if(d.querySelector('script[src="'+src+'"]'))return resolve();const s=d.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Nu s-a încărcat '+src));d.head.appendChild(s);});}
function loadCss(href){return new Promise((resolve,reject)=>{if(d.getElementById('crm-sidebar-theme'))return resolve();const link=d.createElement('link');link.id='crm-sidebar-theme';link.rel='stylesheet';link.href=href;link.onload=resolve;link.onerror=()=>reject(new Error('Nu s-a încărcat '+href));d.head.appendChild(link);});}
async function start(){
 try{
  await loadCss('components/sidebar-theme.css?v=20261202-icons2');
  await load('services/supabase.js');await load('services/auth.js');await load('services/permissions.js?v=20261225-video-studio4');await load('modules/module-registry.js?v=20261225-video-studio3');await load('components/internal-toast-feed.js');
  if(!w.VALMEX_AUTH||!w.VALMEX_PERMISSIONS||!Array.isArray(w.VALMEX_MODULES))throw new Error('Dependințe navigare lipsă.');
  const ctx=await w.VALMEX_AUTH.requireSession();if(!ctx)return;const profile=ctx.profile;
  const modules=w.VALMEX_MODULES.filter(m=>m.id==='dashboard'||w.VALMEX_PERMISSIONS.canSeeModule(m.id,profile));
  function iconSvg(key){return typeof w.VALMEX_ICON_SVG==='function'?w.VALMEX_ICON_SVG(key):'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>'}

  const style=d.createElement('style');style.id='valmex-persistent-nav-style';style.textContent=':root{--vm-red:#e30613}#vm-globalbar{position:fixed;left:0;top:0;bottom:0;z-index:9999;width:264px;background:linear-gradient(180deg,#171a22,#11141a);color:#fff;display:flex;flex-direction:column;gap:16px;padding:20px 14px;overflow:auto;font-family:Inter,Arial,sans-serif;box-shadow:8px 0 30px #1112}#vm-globalbar .brand{font-size:25px;font-weight:900;letter-spacing:-1.5px;padding:5px 10px 15px;border-bottom:1px solid #383838}#vm-globalbar .brand span{color:#e30613}#vm-globalbar .brand small{display:block;font-size:9px;letter-spacing:1.7px;color:#999;margin-top:4px}#vm-globalbar nav{display:grid;gap:4px}#vm-globalbar .navgroup{display:grid;gap:3px}#vm-globalbar .navtitle{font-size:9px;letter-spacing:1.4px;color:#888;padding:9px 10px 5px;text-transform:uppercase}#vm-globalbar nav a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;color:#c9c9c9;font-size:12px;text-decoration:none}#vm-globalbar nav a:hover,#vm-globalbar nav a.active{background:#2c2c2c;color:#fff}#vm-globalbar nav a.active{box-shadow:inset 3px 0 #e30613}#vm-globalbar nav a .navicon{width:29px;height:29px;border-radius:8px;background:#ffffff12;display:grid;place-items:center;flex:none}#vm-globalbar nav a .navicon svg{width:17px;height:17px}#vm-globalbar nav a.active .navicon{background:#e30613;color:white}#vm-globalbar .right{display:flex;flex-direction:column;align-items:stretch;gap:8px;padding:0 8px;margin-top:auto}#vm-globalbar .nav-signout{width:100%;padding:10px 12px;border:1px solid #ffffff20;background:#ffffff0b;border-radius:10px;color:#d4d9e0;font-size:12px;font-weight:700;cursor:pointer;text-align:left}#vm-globalbar .nav-signout:hover{background:#ffffff16;color:#fff}#vm-globalbar .sidefoot{border-top:1px solid #ffffff14;padding:10px 2px 0;color:#747d89;font-size:10px;line-height:1.7}#vm-globalbar .website{padding:10px 12px;border:1px solid #ffffff20;background:#ffffff10;border-radius:12px;color:#fff;text-decoration:none;font-size:12px}#vm-globalbar .toggle{display:none}#vm-nav-shade{display:none;position:fixed;inset:0;background:#0c1424a3;z-index:9997}#vm-nav-shade.on{display:block}#vm-nav-mobile-trigger{display:none}body{margin-left:264px!important}@media(max-width:1024px){#vm-globalbar{width:min(280px,85vw);transform:translateX(-105%);transition:transform .22s}#vm-globalbar.open{transform:translateX(0)}#vm-globalbar .toggle{display:block;width:40px;height:40px;background:#ffffff12;color:#fff;border:1px solid #ffffff20;border-radius:9px;font-size:22px;cursor:pointer}body{margin-left:0!important}#vm-nav-mobile-trigger{display:block;position:fixed;top:8px;left:8px;z-index:9998;border:1px solid #ddd;background:#fff;color:#222;border-radius:10px;width:42px;height:42px;font-size:20px;box-shadow:0 2px 8px #0002}}';d.head.appendChild(style);
  const bar=d.createElement('header');bar.id='vm-globalbar';bar.innerHTML='<div class="brand">VAL<span>MEX</span><small>BUSINESS SYSTEM</small></div><nav id="vm-crm-module-menu" aria-label="Navigare CRM"></nav><div class="right"><a class="website" href="../index.html" target="_blank" rel="noopener">Website VALMEX ↗</a><button class="nav-signout" type="button">Deconectare</button><button class="toggle" type="button" aria-label="Navigare CRM" aria-controls="vm-crm-module-menu" aria-haspopup="true" aria-expanded="false">☰</button><div class="sidefoot">VALMEX.md · Business Management System<br>Cont autentificat</div></div>';
  const nav=bar.querySelector('nav'),toggle=bar.querySelector('.toggle'),groups=[...new Set(modules.map(m=>m.group).filter(Boolean))];
  const dash=modules.find(m=>m.id==='dashboard');if(dash){const g=d.createElement('section');g.className='navgroup';g.innerHTML='<div class="navtitle">General</div>';const a=d.createElement('a');a.href=dash.href;a.className=dash.href===location.pathname.split('/').pop()?'active':'';a.innerHTML='<span class="navicon">'+iconSvg('dashboard')+'</span>'+dash.title;g.appendChild(a);nav.appendChild(g);}
  groups.forEach(group=>{const subset=modules.filter(m=>m.id!=='dashboard'&&m.group===group);if(!subset.length)return;const g=d.createElement('section');g.className='navgroup';const heading=d.createElement('div');heading.className='navtitle';heading.textContent=group;g.appendChild(heading);subset.forEach(m=>{const a=d.createElement('a');a.href=m.id==='auto-tracker'?m.href+'?v=20261203-diagnostic3':m.href;a.className=m.href===location.pathname.split('/').pop()?'active':'';if(a.className)a.setAttribute('aria-current','page');const ic=d.createElement('span');ic.className='navicon';ic.innerHTML=iconSvg(m.id);a.append(ic,d.createTextNode(m.title));g.appendChild(a);});nav.appendChild(g);});
  if(w.VALMEX_PERMISSIONS.canSeeModule('trash',profile)){const trashLink=d.createElement('a');trashLink.href='cos.html';trashLink.className=location.pathname.split('/').pop()==='cos.html'?'active':'';trashLink.innerHTML='<span class="navicon">'+iconSvg('trash')+'</span>Coșul de gunoi';trashLink.style.marginTop='auto';nav.appendChild(trashLink);}
  const signout=bar.querySelector('.nav-signout');signout.addEventListener('click',()=>w.VALMEX_AUTH.signOut());
  const shade=d.createElement("div");shade.id="vm-nav-shade";d.body.appendChild(shade);const trigger=d.createElement("button");trigger.id="vm-nav-mobile-trigger";trigger.textContent="☰";trigger.setAttribute("aria-label","Navigare CRM");trigger.setAttribute("aria-controls","vm-crm-module-menu");trigger.setAttribute("aria-expanded","false");const pageHeader=d.querySelector("header.top,.top:not(#vm-globalbar)");if(pageHeader){trigger.className="vm-nav-inline-trigger";pageHeader.prepend(trigger)}else{trigger.className="vm-nav-fixed-trigger";d.body.classList.add("vm-nav-fixed-trigger");d.body.appendChild(trigger)}function close(){bar.classList.remove("open");shade.classList.remove("on");toggle.setAttribute("aria-expanded","false");trigger.setAttribute("aria-expanded","false")}toggle.onclick=()=>{const opened=!bar.classList.contains("open");bar.classList.toggle("open",opened);shade.classList.toggle("on",opened);toggle.setAttribute("aria-expanded",String(opened))};trigger.onclick=()=>{const opened=!bar.classList.contains("open");bar.classList.toggle("open",opened);shade.classList.toggle("on",opened);trigger.setAttribute("aria-expanded",String(opened))};shade.onclick=close;nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));d.addEventListener('keydown',e=>{if(e.key==='Escape')close()});d.body.prepend(bar);ensurePushScript();
  async function updateGlobalUnreadBadge(){
   try{
    const db=w.VALMEX_DB;if(!db)return;
    const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user?.id)return;
    const countFor=async(types)=>{
      const {data,error}=await db.from("crm_notifications").select("id").eq("recipient_id",user.id).is("read_at",null).in("event_type",types);
      if(error){console.warn("Unread notification query failed:",error);return null;}
      return Array.isArray(data)?data.length:0;
    };
    const countUnreadChatMessages=async()=>{
      try{const {data:{session}}=await db.auth.getSession();if(!session?.access_token)return null;
       const response=await fetch("https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-chat-api",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_xbF3ggFeZ475werOTmFWvA_Ho_cxYov","Authorization":"Bearer "+session.access_token},body:JSON.stringify({action:"staff_inbox",status:""})});
       if(!response.ok)return null;const payload=await response.json();if(payload.error)return null;
       return (payload.conversations||[]).reduce((sum,item)=>sum+Math.max(0,Number(item.staff_unread_count)||0),0);
      }catch(_){return null}
    };
    const {count:leadCount,error:leadError}=await db.from("lead_events").select("id",{count:"exact",head:true}).eq("status","nou");
    const [chat,offers,projects,tasks,phone]=await Promise.all([
      countUnreadChatMessages(),countFor(["offer","followup"]),countFor(["project"]),countFor(["task"]),countFor(["phone"])
    ]);
    const targets=[
      {href:"chat.html",count:chat},
      {href:"oferte.html",count:offers},
      {href:"proiecte.html",count:projects},
      {href:"sarcini.html",count:tasks},
      {href:"phone/index.html",count:phone},
      {href:"lead-tracker.html",count:leadError?null:(leadCount||0)}
    ];
    targets.forEach(({href,count})=>{
      const a=nav.querySelector('a[href="'+href+'"]');if(!a)return;
      let badge=a.querySelector(".vm-unread-badge");
      if(!badge){badge=d.createElement("span");badge.className="vm-unread-badge";badge.style.cssText="margin-left:auto;background:#e30613;color:#fff;border-radius:20px;padding:3px 7px;font-size:10px;font-weight:800";a.append(badge);}
      badge.textContent=count||"";badge.hidden=!count;
    });
   }catch(e){console.warn("Unread badges failed",e)}
  }
  let badgeRefreshTimer=null;
  function scheduleBadgeRefresh(){
   if(badgeRefreshTimer!==null)clearTimeout(badgeRefreshTimer);
   badgeRefreshTimer=setTimeout(()=>{badgeRefreshTimer=null;updateGlobalUnreadBadge();},250);
  }
  scheduleBadgeRefresh();
  if(w.__vmxPersistentNotifChannel&&w.VALMEX_DB)w.VALMEX_DB.removeChannel(w.__vmxPersistentNotifChannel);
  (async()=>{
   const db=w.VALMEX_DB;if(!db)return;
   const {data:{user}}=await db.auth.getUser();if(user?.id){
    const channel=db.channel("persistent-notif-badge-"+user.id);
    channel.on("postgres_changes",{event:"*",schema:"public",table:"crm_notifications",filter:"recipient_id=eq."+user.id},scheduleBadgeRefresh)
     .on("postgres_changes",{event:"*",schema:"public",table:"lead_events"},scheduleBadgeRefresh);
    w.__vmxPersistentNotifChannel=channel.subscribe(status=>{w.__VMX_BADGE_SUB_STATUS=status;if(status==="SUBSCRIBED")scheduleBadgeRefresh();});
   }
  })();
 }catch(e){console.error('VALMEX centralized navigation failed:',e);}
}

function ensurePushScript(){if(d.querySelector('script[data-valmex-fcm-init]'))return;const loadRegister=()=>{if(d.querySelector('script[data-valmex-fcm-init]'))return;const f=d.createElement('script');f.src='fcm-register.js?v=20261201-popup1';f.dataset.valmexFcmInit='1';f.defer=true;d.head.appendChild(f);};if(d.querySelector('script[data-valmex-fcm-config]')){loadRegister();return;}const c=d.createElement('script');c.src='fcm-config.js?v=20261130-fcm2';c.dataset.valmexFcmConfig='1';c.onload=loadRegister;c.onerror=loadRegister;c.defer=true;d.head.appendChild(c);}
start();
})(window,document);