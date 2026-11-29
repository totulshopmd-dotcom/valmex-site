/* VALMEX CRM — centralized persistent navigation (legacy-page adapter). */
(function(w,d){
'use strict';
if(d.getElementById('vm-globalbar')||location.pathname.split('/').pop()==='dashboard.html'||d.getElementById('valmexApp'))return;
function load(src){return new Promise((resolve,reject)=>{if(d.querySelector('script[src="'+src+'"]'))return resolve();const s=d.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Nu s-a încărcat '+src));d.head.appendChild(s);});}
async function start(){
 try{
  await load('services/supabase.js');await load('services/auth.js');await load('services/permissions.js');await load('modules/module-registry.js');await load('components/internal-toast-feed.js');
  if(!w.VALMEX_AUTH||!w.VALMEX_PERMISSIONS||!Array.isArray(w.VALMEX_MODULES))throw new Error('Dependințe navigare lipsă.');
  const ctx=await w.VALMEX_AUTH.requireSession();if(!ctx)return;const profile=ctx.profile;
  const modules=w.VALMEX_MODULES.filter(m=>m.id==='dashboard'||w.VALMEX_PERMISSIONS.canSeeModule(m.id,profile));
  const icons={'dashboard':'⌂','clients':'♙','projects':'▦','project-file':'▧','calculator':'⌗','quotations':'▤','chat':'✉','forms':'▤','tasks':'☑','timesheet':'◷','employees':'♧','documents':'▧','contracts':'▣','materials':'▥','finance':'₾','warranties':'◇','interventions':'⚒','reports':'▥','cms':'⚙','settings':'⚙','audit':'≋'};
  const style=d.createElement('style');style.textContent='#vm-globalbar{position:fixed;left:0;top:0;bottom:0;z-index:9999;width:250px;background:linear-gradient(180deg,#171a22,#11141a);color:#fff;display:flex;flex-direction:column;align-items:stretch;gap:12px;padding:20px 14px;overflow:auto;font-family:Inter,system-ui,Arial;box-shadow:8px 0 30px #1112}#vm-globalbar .brand{font-weight:950;font-size:25px;white-space:nowrap;letter-spacing:-1.4px;color:#fff;padding:5px 10px 15px;border-bottom:1px solid #383838}#vm-globalbar .brand span{color:#e30613}#vm-globalbar .right{display:flex;align-items:center;gap:10px;padding:0 8px}#vm-globalbar .website{padding:10px 12px;border:1px solid #ffffff20;background:#ffffff10;border-radius:12px;color:#fff;text-decoration:none;font-size:12px}#vm-globalbar .toggle{display:none}#vm-globalbar nav{display:block;position:static;width:100%;background:transparent;border:0;border-radius:0;box-shadow:none;padding:0;max-height:none;overflow:visible}#vm-globalbar nav div{padding:10px 10px 5px!important;color:#888!important;font-size:9px!important;font-weight:800!important;text-transform:uppercase!important;letter-spacing:1.4px!important}#vm-globalbar nav a{display:flex;gap:10px;align-items:center;color:#c9c9c9;text-decoration:none;font-size:12px;font-weight:650;padding:9px 10px;border-radius:9px;min-height:46px}#vm-globalbar nav a:hover{background:#2c2c2c;color:#fff}#vm-globalbar nav a.active{background:#2c2c2c;color:#fff;box-shadow:inset 3px 0 #e30613}#vm-globalbar .navicon{width:29px;height:29px;display:grid;place-items:center;background:#ffffff12;border-radius:8px;font-size:16px;flex:none}#vm-globalbar nav a.active .navicon{background:#e30613;color:white}body{margin-left:250px!important}@media(max-width:900px){#vm-globalbar{width:min(280px,85vw);transform:translateX(-105%);transition:transform .22s}#vm-globalbar.open{transform:translateX(0)}#vm-globalbar .toggle{display:block;width:40px;height:40px;background:#ffffff12;color:#fff;border:1px solid #ffffff20;border-radius:9px;font-size:22px;cursor:pointer}body{margin-left:0!important}#vm-nav-mobile-trigger{position:fixed;top:8px;left:8px;z-index:9998;border:1px solid #ddd;background:#fff;color:#222;border-radius:10px;width:42px;height:42px;font-size:20px;box-shadow:0 2px 8px #0002}}';d.head.appendChild(style);d.head.appendChild(style);
  const bar=d.createElement('header');bar.id='vm-globalbar';bar.innerHTML='<div class="brand">VAL<span>MEX</span></div><div class="right"><a class="website" href="../index.html" target="_blank" rel="noopener">Website ↗</a><button class="toggle" type="button" aria-label="Navigare CRM" aria-controls="vm-crm-module-menu" aria-haspopup="true" aria-expanded="false">☰</button></div><nav id="vm-crm-module-menu" aria-label="Navigare CRM"></nav>';
  const nav=bar.querySelector('nav'),toggle=bar.querySelector('.toggle'),groups=[...new Set(modules.map(m=>m.group).filter(Boolean))];
  groups.forEach(group=>{const subset=modules.filter(m=>m.group===group);if(!subset.length)return;const heading=d.createElement('div');heading.style.cssText='grid-column:1/-1;padding:8px 10px 3px;color:#777;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:1px';heading.textContent=group;nav.appendChild(heading);subset.forEach(m=>{const a=d.createElement('a');a.href=m.href;a.className=m.href===location.pathname.split('/').pop()?'active':'';if(a.className)a.setAttribute('aria-current','page');const ic=d.createElement('span');ic.className='navicon';ic.textContent=icons[m.id]||'•';a.append(ic,d.createTextNode(m.title));nav.appendChild(a);});});
  function close(){bar.classList.remove('open');toggle.setAttribute('aria-expanded','false')}toggle.onclick=()=>{const opened=!bar.classList.contains('open');bar.classList.toggle('open',opened);toggle.setAttribute('aria-expanded',String(opened))};if(innerWidth<=900){const trigger=d.createElement('button');trigger.id='vm-nav-mobile-trigger';trigger.textContent='☰';trigger.setAttribute('aria-label','Navigare CRM');trigger.onclick=()=>bar.classList.toggle('open');d.body.appendChild(trigger);}nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));d.addEventListener('keydown',e=>{if(e.key==='Escape')close()});d.body.prepend(bar);
  async function updateGlobalUnreadBadge(){
   try{
    const db=w.VALMEX_DB;if(!db)return;
    const {data:{user},error:authError}=await db.auth.getUser();if(authError||!user?.id)return;
    const countFor=async(types)=>{
      const {count,error}=await db.from("crm_notifications").select("id",{count:"exact",head:true}).eq("recipient_id",user.id).is("read_at",null).in("event_type",types);
      return error?null:(count||0);
    };
    const [{count:formCount,error:formError},{count:leadCount,error:leadError}]=await Promise.all([
      db.from("lead_events").select("id",{count:"exact",head:true}).in("source",["website_form","contact_form"]).eq("status","nou"),
      db.from("lead_events").select("id",{count:"exact",head:true}).eq("status","nou")
    ]);
    const counts=await Promise.all([countFor(["chat"]),countFor(["offer","followup"])]);
    const targets=[{href:"chat.html",count:counts[0]},{href:"oferte.html",count:counts[1]},{href:"formulare.html",count:formError?null:(formCount||0)},{href:"lead-tracker.html",count:leadError?null:(leadCount||0)}];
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
start();
})(window,document);