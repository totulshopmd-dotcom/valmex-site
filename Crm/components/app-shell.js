(function (w, d) {
  'use strict';
  const style = `
  :root{--vm-red:#e30613;--vm-ink:#171717;--vm-muted:#747474;--vm-line:#e8e8e8;--vm-bg:#f4f5f7;--vm-white:#fff}
  *{box-sizing:border-box}body{margin:0;background:var(--vm-bg);color:#202020;font:14px Inter,Arial,sans-serif}a{color:inherit;text-decoration:none}button{font:inherit;cursor:pointer}
  .vm-app{min-height:100vh;display:grid;grid-template-columns:250px minmax(0,1fr)}.vm-side{background:linear-gradient(180deg,#171a22,#11141a);color:#fff;padding:20px 14px;display:flex;flex-direction:column;gap:16px;min-height:100vh;position:sticky;top:0;height:100vh;overflow:auto;box-shadow:8px 0 30px #1112}
  .vm-brand{font-size:25px;font-weight:900;letter-spacing:-1.5px;padding:5px 10px 15px;border-bottom:1px solid #383838}.vm-brand span{color:var(--vm-red)}.vm-brand small{display:block;font-size:9px;letter-spacing:1.7px;color:#999;margin-top:4px}
  .vm-navgroup{display:grid;gap:3px}.vm-navtitle{font-size:9px;letter-spacing:1.4px;color:#888;padding:9px 10px 5px;text-transform:uppercase}.vm-nav a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;color:#c9c9c9;font-size:12px}.vm-nav a:hover,.vm-nav a.active{background:#2c2c2c;color:#fff}.vm-nav a.active{box-shadow:inset 3px 0 var(--vm-red)}.vm-nav a .vm-ico{width:29px;height:29px;border-radius:8px;background:#ffffff12;display:grid;place-items:center;font-size:14px;flex:none}.vm-nav a.active .vm-ico{background:var(--vm-red);color:#fff}.vm-sidefoot{margin-top:auto;border-top:1px solid #383838;padding:14px 10px;color:#999;font-size:10px;line-height:1.6}
  .vm-main{min-width:0}.vm-top{height:66px;background:#fff;border-bottom:1px solid var(--vm-line);display:flex;align-items:center;justify-content:space-between;padding:0 26px;position:sticky;top:0;z-index:5}.vm-topleft,.vm-user{display:flex;align-items:center;gap:12px}.vm-menu{display:none;border:0;background:none;font-size:22px}.vm-crumb{font-size:11px;color:#888}.vm-user strong{display:block;font-size:12px}.vm-user small{color:#888;font-size:10px}.vm-avatar{width:32px;height:32px;border-radius:50%;background:#222;color:white;display:grid;place-items:center;font-weight:bold}
  .vm-content{max-width:1320px;margin:auto;padding:28px}.vm-head{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:20px}.vm-eyebrow{font-size:10px;letter-spacing:1.5px;color:var(--vm-red);font-weight:800;margin-bottom:7px}.vm-head h1{font-size:26px;margin:0 0 6px;letter-spacing:-.5px}.vm-sub{margin:0;color:var(--vm-muted);font-size:12px;line-height:1.5}.vm-status{font-size:10px;font-weight:700;padding:6px 10px;border-radius:20px;background:#fff4df;color:#946200;white-space:nowrap}
  .vm-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.vm-card{background:#fff;border:1px solid var(--vm-line);border-radius:11px;padding:16px}.vm-card h2{font-size:13px;margin:0 0 7px}.vm-card p{font-size:11px;color:#777;line-height:1.5;margin:0}.vm-empty{background:#fff;border:1px dashed #d9d9d9;border-radius:11px;padding:35px 20px;text-align:center;margin-top:14px}.vm-empty strong{display:block;font-size:14px;margin-bottom:8px}.vm-empty p{max-width:560px;margin:0 auto;color:#777;font-size:12px;line-height:1.6}
  .vm-actions{display:flex;gap:8px;flex-wrap:wrap}.vm-btn{border:0;border-radius:7px;padding:10px 13px;background:#222;color:#fff;font-size:11px;font-weight:700}.vm-btn.secondary{background:#fff;color:#222;border:1px solid var(--vm-line)}.vm-footer-note{font-size:10px;color:#888;margin-top:20px;line-height:1.5}
  @media(max-width:900px){.vm-app{grid-template-columns:1fr}.vm-side{position:fixed;z-index:20;left:0;top:0;bottom:0;width:260px;transform:translateX(-105%);transition:.2s}.vm-side.open{transform:none;box-shadow:12px 0 35px #0003}.vm-menu{display:block}.vm-top{padding:0 15px}.vm-content{padding:22px 15px}.vm-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:560px){.vm-grid{grid-template-columns:1fr}.vm-head{flex-direction:column}.vm-head h1{font-size:23px}.vm-user small{display:none}}
  `;
  function addStyle(){if(d.getElementById('valmex-shell-style'))return;const s=d.createElement('style');s.id='valmex-shell-style';s.textContent=style;d.head.appendChild(s)}
  function navHtml(active, profile){
    const icons={dashboard:'⌂',clients:'♙',projects:'▦','project-file':'▧',calculator:'⌗',quotations:'▤',chat:'✉',tasks:'☑',timesheet:'◷',employees:'♧',documents:'▧',contracts:'▣',materials:'▥',finance:'₾',warranties:'◇',interventions:'⚒',reports:'▥',notifications:'♢',cms:'⚙',settings:'⚙',audit:'≋'};
    const dashboard='<div class="vm-navgroup"><div class="vm-navtitle">Platformă</div><a class="'+(active==='dashboard'?'active':'')+'" href="dashboard.html"><span class="vm-ico">⌂</span>Dashboard</a></div>';
    const groups=['General','Comercial','Operațiuni','Comunicare','Service','Management','Administrare'];
    return dashboard+groups.map(group=>{const items=(w.VALMEX_MODULES||[]).filter(m=>m.id!=='dashboard'&&m.group===group&&w.VALMEX_PERMISSIONS.canSeeModule(m.id==='employees'?'employees':m.id,profile));if(!items.length)return '';return `<div class="vm-navgroup"><div class="vm-navtitle">${group}</div>${items.map(m=>`<a class="${m.id===active?'active':''}" href="${m.href}"><span class="vm-ico">${icons[m.id]||'•'}</span>${m.title}</a>`).join('')}</div>`}).join('');
  }
  async function mount(config){
    addStyle();const root=d.getElementById('valmexApp');if(!root)return;
    try{
      const ctx=await w.VALMEX_AUTH.requireSession();if(!ctx)return;
      const {profile,session}=ctx;
      if(!w.VALMEX_PERMISSIONS.canSeeModule(config.id,profile)){
        root.innerHTML='<div style="max-width:760px;margin:40px auto;padding:24px;border:1px solid #e8e8e8;border-radius:12px;background:#fff;color:#222"><h2 style="margin-top:0">Acces restricționat</h2><p>Contul nu are permisiunea necesară pentru acest modul. Dacă accesul este necesar, solicită administratorului modificarea drepturilor.</p><a href="dashboard.html">Înapoi la Dashboard</a></div>';
        return;
      }
      root.innerHTML=`<div class="vm-app"><aside class="vm-side" id="vmSidebar"><div class="vm-brand">VAL<span>MEX</span><small>BUSINESS SYSTEM</small></div><nav class="vm-nav">${navHtml(config.id,profile)}</nav><div class="vm-sidefoot">VALMEX.md · Business Management System<br>Cont autentificat</div></aside><main class="vm-main"><header class="vm-top"><div class="vm-topleft"><button class="vm-menu" id="vmMenu" aria-label="Deschide meniul">☰</button><div class="vm-crumb">VALMEX / ${config.title}</div></div><div class="vm-user"><div><strong>${escapeHtml(profile.full_name||session.user.email||'Utilizator')}</strong><small>${escapeHtml(profile.role||'Utilizator')}</small></div><div class="vm-avatar">${escapeHtml((profile.full_name||'V').trim().slice(0,1).toUpperCase())}</div><button class="vm-btn secondary" id="vmLogout">Ieșire</button></div></header><div class="vm-content"><div class="vm-head"><div><div class="vm-eyebrow">${escapeHtml(config.group||'VALMEX MODULE')}</div><h1>${escapeHtml(config.title)}</h1><p class="vm-sub">${escapeHtml(config.description||'')}</p></div></div><div class="vm-grid">${(config.sections||[]).map(s=>`<section class="vm-card"><h2>${escapeHtml(s.title)}</h2><p>${escapeHtml(s.description)}</p></section>`).join('')}</div><section class="vm-empty"><strong>${escapeHtml(config.emptyTitle||'Spațiul modulului este pregătit')}</strong><p>${escapeHtml(config.emptyText||'Interfața și navigarea sunt create. Conectarea operațională la tabelele și regulile existente se face etapizat, fără a modifica datele sau formulele deja folosite.')}</p></section><p class="vm-footer-note">Acest ecran reprezintă structura modulului. Nu execută operațiuni asupra bazei de date și nu modifică înregistrări. Accesul real la date va fi impus în Supabase prin RLS și funcții securizate.</p></div></main></div>`;
      d.getElementById('vmMenu').addEventListener('click',()=>d.getElementById('vmSidebar').classList.toggle('open'));
      d.getElementById('vmLogout').addEventListener('click',()=>w.VALMEX_AUTH.signOut());
      if(config.id==='finance' && w.VALMEX_FINANCE){
        await w.VALMEX_FINANCE.mount(d.querySelector('.vm-content'),ctx);
      }
      if(config.id==='materials' && w.VALMEX_MATERIAL_CATALOG){
        await w.VALMEX_MATERIAL_CATALOG.mount(d.querySelector('.vm-content'),ctx);
      }
    }catch(e){root.innerHTML=`<div style="padding:30px;color:#a00">Nu s-a putut încărca modulul: ${escapeHtml(e.message||e)}</div>`}
  }
  function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  w.VALMEX_APP_SHELL=Object.freeze({mount});
})(window,document);
