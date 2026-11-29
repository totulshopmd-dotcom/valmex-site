/* VALMEX CRM — centralized persistent navigation (legacy-page adapter). */
(function(w,d){
'use strict';
if(d.getElementById('vm-globalbar')||location.pathname.split('/').pop()==='dashboard.html'||d.getElementById('valmexApp'))return;
function load(src){return new Promise((resolve,reject)=>{if(d.querySelector('script[src="'+src+'"]'))return resolve();const s=d.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Nu s-a încărcat '+src));d.head.appendChild(s);});}
async function start(){
 try{
  await load('services/supabase.js');await load('services/auth.js');await load('services/permissions.js');await load('modules/module-registry.js');
  if(!w.VALMEX_AUTH||!w.VALMEX_PERMISSIONS||!Array.isArray(w.VALMEX_MODULES))throw new Error('Dependințe navigare lipsă.');
  const ctx=await w.VALMEX_AUTH.requireSession();if(!ctx)return;const profile=ctx.profile;
  const modules=w.VALMEX_MODULES.filter(m=>m.id==='dashboard'||w.VALMEX_PERMISSIONS.canSeeModule(m.id,profile));
  const icons={'dashboard':'⌂','clients':'♙','projects':'▦','project-file':'▧','calculator':'⌗','quotations':'▤','chat':'✉','forms':'▤','tasks':'☑','timesheet':'◷','employees':'♧','documents':'▧','contracts':'▣','materials':'▥','finance':'₾','warranties':'◇','interventions':'⚒','reports':'▥','cms':'⚙','settings':'⚙','audit':'≋'};
  const style=d.createElement('style');style.textContent='#vm-globalbar{position:sticky;top:0;z-index:9999;width:100%;background:#fff;color:#171a22;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;min-height:64px;box-shadow:0 1px 8px #0001;border-bottom:1px solid #e8ebf0;font-family:system-ui,Arial}#vm-globalbar .brand{font-weight:950;font-size:24px;white-space:nowrap;letter-spacing:-1.4px;color:#171a22}#vm-globalbar .brand span{color:#e30613}#vm-globalbar .right{display:flex;align-items:center;gap:10px}#vm-globalbar .website{padding:10px 12px;border:1px solid #e4e7ed;background:#fff;border-radius:12px;color:#222;text-decoration:none;font-size:12px}#vm-globalbar .toggle{width:44px;height:44px;background:#fff;color:#202631;border:1px solid #e4e7ed;border-radius:12px;font-size:22px;cursor:pointer}#vm-globalbar .toggle:focus-visible,#vm-globalbar nav a:focus-visible,#vm-globalbar .website:focus-visible{outline:3px solid #e30613;outline-offset:2px}#vm-globalbar nav{display:none;position:absolute;right:12px;top:calc(100% + 6px);width:min(460px,calc(100vw - 24px));background:#fff;border:1px solid #e5e7eb;border-radius:15px;box-shadow:0 18px 48px #0003;padding:10px;grid-template-columns:repeat(2,minmax(0,1fr));max-height:75vh;overflow:auto}#vm-globalbar nav.open{display:grid}#vm-globalbar nav a{display:flex;gap:10px;align-items:center;color:#252b35;text-decoration:none;font-size:13px;font-weight:650;padding:12px 10px;border-radius:10px;min-height:46px}#vm-globalbar nav a:hover{background:#f3f4f6}#vm-globalbar nav a.active{background:#fff1f2;color:#b9000d}#vm-globalbar .navicon{width:28px;height:28px;display:grid;place-items:center;background:#f1f2f5;border-radius:8px;font-size:16px;flex:none}#vm-globalbar nav a.active .navicon{background:#e30613;color:white}@media(max-width:500px){#vm-globalbar{padding:8px 12px;min-height:58px}#vm-globalbar .brand{font-size:22px}#vm-globalbar .website{padding:9px 8px;font-size:11px}#vm-globalbar nav{grid-template-columns:1fr;left:8px;right:8px;width:auto}}';d.head.appendChild(style);
  const bar=d.createElement('header');bar.id='vm-globalbar';bar.innerHTML='<div class="brand">VAL<span>MEX</span></div><div class="right"><a class="website" href="../index.html" target="_blank" rel="noopener">Website ↗</a><button class="toggle" type="button" aria-label="Navigare CRM" aria-controls="vm-crm-module-menu" aria-haspopup="true" aria-expanded="false">☰</button></div><nav id="vm-crm-module-menu" aria-label="Navigare CRM"></nav>';
  const nav=bar.querySelector('nav'),toggle=bar.querySelector('.toggle'),groups=['General','Comercial','Operațiuni','Comunicare','Service','Management','Administrare'];
  groups.forEach(group=>{const subset=modules.filter(m=>m.group===group);if(!subset.length)return;const heading=d.createElement('div');heading.style.cssText='grid-column:1/-1;padding:8px 10px 3px;color:#777;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:1px';heading.textContent=group;nav.appendChild(heading);subset.forEach(m=>{const a=d.createElement('a');a.href=m.href;a.className=m.href===location.pathname.split('/').pop()?'active':'';if(a.className)a.setAttribute('aria-current','page');const ic=d.createElement('span');ic.className='navicon';ic.textContent=icons[m.id]||'•';a.append(ic,d.createTextNode(m.title));nav.appendChild(a);});});
  function close(){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false')}toggle.onclick=()=>{const opened=!nav.classList.contains('open');nav.classList.toggle('open',opened);toggle.setAttribute('aria-expanded',String(opened))};nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));d.addEventListener('click',e=>{if(!bar.contains(e.target))close()});d.addEventListener('keydown',e=>{if(e.key==='Escape')close()});d.body.prepend(bar);
  let lastNotifIds=new Set();
  function showNotifToast(row){if(!row)return;let host=d.getElementById("vm-crm-toast-host");if(!host){host=d.createElement("div");host.id="vm-crm-toast-host";host.style.cssText="position:fixed;right:16px;top:82px;z-index:100000;display:flex;flex-direction:column;gap:8px;max-width:min(360px,calc(100vw - 32px));";d.body.appendChild(host);}const toast=d.createElement("div");toast.style.cssText="background:#171a22;color:#fff;border-left:4px solid #e30613;border-radius:12px;padding:12px 15px;box-shadow:0 10px 28px #0003;font:13px system-ui,Arial;";const title=d.createElement("div");title.style.fontWeight="800";title.style.marginBottom="4px";title.textContent=row.title||"Notificare VALMEX";const body=d.createElement("div");body.style.cssText="color:#d4d8df;line-height:1.4";body.textContent=row.body||"Notificare nouă";toast.append(title,body);host.appendChild(toast);setTimeout(()=>{toast.style.transition="opacity .4s,transform .4s";toast.style.opacity="0";toast.style.transform="translateX(20px)";setTimeout(()=>toast.remove(),450)},5000);if(host.children.length>3)host.firstElementChild.remove();}
  async function updateGlobalUnreadBadge(){
   try{
    const db=w.VALMEX_DB;if(!db)return;
    const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user?.id)return;
    const countFor=async(types)=>{
      const {count,error}=await db.from("crm_notifications").select("id",{count:"exact",head:true}).eq("recipient_id",user.id).is("read_at",null).in("event_type",types);
      return error?null:(count||0);
    };
    const {count:formCount,error:formError}=await db.from("lead_events").select("id",{count:"exact",head:true}).in("source",["website_form","contact_form"]).eq("status","nou");
    const counts=await Promise.all([countFor(["chat"]),countFor(["offer"])]);
    const targets=[{href:"chat.html",count:counts[0]},{href:"oferte.html",count:counts[1]},{href:"formulare.html",count:formError?null:(formCount||0)}];
    targets.forEach(({href,count})=>{
      const a=nav.querySelector('a[href="'+href+'"]');if(!a)return;
      let badge=a.querySelector(".vm-unread-badge");
      if(!badge){badge=d.createElement("span");badge.className="vm-unread-badge";badge.style.cssText="margin-left:auto;background:#e30613;color:#fff;border-radius:20px;padding:3px 7px;font-size:10px;font-weight:800";a.append(badge);}
      badge.textContent=count||"";badge.hidden=!count;
    });
   }catch(e){console.warn("Unread badges failed",e)}
  }
  updateGlobalUnreadBadge();
  if(w.__vmxPersistentNotifChannel&&w.VALMEX_DB)w.VALMEX_DB.removeChannel(w.__vmxPersistentNotifChannel);
  (async()=>{
   const db=w.VALMEX_DB;if(!db)return;
   const {data:{user}}=await db.auth.getUser();if(user?.id)w.__vmxPersistentNotifChannel=db.channel("persistent-notif-badge-"+user.id)
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"crm_notifications",filter:"recipient_id=eq."+user.id},payload=>{
      updateGlobalUnreadBadge();
      const row=payload?.new;if(!row)return;
      const type=row.event_type==="chat"?"chat":row.event_type==="offer"?"offer":row.event_type==="lead"?"lead":"other";
      if(w.__VMX_TOAST_FEED_ACTIVE)return;
      try{const audio=new Audio(type==="chat"?"/assets/sounds/Notificare-interna.mp3":"/assets/sounds/Formular-alarme.mp3");audio.play().catch(()=>{});}catch(e){};
      const color=type==="chat"?"#16a34a":type==="offer"?"#d97706":type==="lead"?"#2563eb":"#e30613";
      const label=type==="chat"?"Mesaj nou în chat VALMEX":type==="offer"?"Ofertă nouă":type==="lead"?"Solicitare nouă din website":(row.title||"Notificare VALMEX");
      let host=d.getElementById("vm-crm-toast-host");if(!host){host=d.createElement("div");host.id="vm-crm-toast-host";host.style.cssText="position:fixed;right:16px;top:82px;z-index:100000;display:flex;flex-direction:column;gap:8px;max-width:min(360px,calc(100vw - 32px));";d.body.appendChild(host);}
      const toast=d.createElement("div");toast.style.cssText="background:#171a22;color:#fff;border-left:4px solid "+color+";border-radius:12px;padding:12px 15px;box-shadow:0 10px 28px #0003;font:13px system-ui,Arial;cursor:pointer;";
      const title=d.createElement("div");title.style.fontWeight="800";title.style.marginBottom="4px";title.textContent=row.title||label;
      const body=d.createElement("div");body.style.cssText="color:#d4d8df;line-height:1.4";body.textContent=row.body||label;
      toast.append(title,body);if(row.target_url)toast.onclick=()=>w.location.href=row.target_url;host.appendChild(toast);
      setTimeout(()=>{toast.style.transition="opacity .4s,transform .4s";toast.style.opacity="0";toast.style.transform="translateX(20px)";setTimeout(()=>toast.remove(),450)},5000);if(host.children.length>3)host.firstElementChild.remove();
    }).on("postgres_changes",{event:"UPDATE",schema:"public",table:"crm_notifications",filter:"recipient_id=eq."+user.id},updateGlobalUnreadBadge)
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"lead_events"},updateGlobalUnreadBadge)
    .on("postgres_changes",{event:"UPDATE",schema:"public",table:"lead_events"},updateGlobalUnreadBadge).subscribe();
  })();
 }catch(e){console.error('VALMEX centralized navigation failed:',e);}
}
start();
})(window,document);