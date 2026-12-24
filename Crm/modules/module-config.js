(function(w){
 const configs={
  'oferte':{id:'quotations',title:'Oferte',group:'COMERCIAL',description:'Administrarea ofertelor comerciale și a versiunilor acestora.',sections:[{title:'Registru oferte',description:'Listă unică de oferte asociate clienților și proiectelor.'},{title:'Versiuni și revizii',description:'Păstrarea istoricului și compararea modificărilor.'},{title:'Aprobare ofertă',description:'Flux de verificare și aprobare înainte de transmitere.'}]},
  'sarcini':{id:'tasks',title:'Sarcini',group:'OPERAȚIUNI',description:'Planificarea lucrărilor și urmărirea responsabilităților.',sections:[{title:'Sarcinile mele',description:'Activități atribuite utilizatorului autentificat.'},{title:'Toate sarcinile',description:'Vizualizare în funcție de permisiunile contului.'},{title:'Termene și priorități',description:'Scadențe, stări și notificări de întârziere.'}]},
  'documente':{id:'documents',title:'Documente și garanții',group:'ADMINISTRARE',description:'Dosarele electronice ale clienților și proiectelor VALMEX.',sections:[{title:'Bibliotecă documente',description:'Fișiere organizate pe client, proiect și categorie.'},{title:'Atașamente',description:'Oferte, fotografii, procese-verbale și alte fișiere.'},{title:'Acces și versiuni',description:'Acces privat, istoric și versiuni de documente.'}]},
  'contracte':{id:'contracts',title:'Contracte',group:'ADMINISTRARE',description:'Evidența contractelor și a documentelor contractuale.',sections:[{title:'Registru contracte',description:'Contracte asociate clientului și proiectului.'},{title:'Documente contractuale',description:'Fișiere, anexe și versiuni.'},{title:'Termene',description:'Date de semnare, valabilitate și obligații.'}]},
  'materiale':{id:'materials',title:'Materiale și aprovizionare',group:'OPERAȚIUNI',description:'Evidența materialelor planificate și utilizate în lucrări.',sections:[{title:'Catalog materiale',description:'Denumiri, unități de măsură și categorii.'},{title:'Necesar pe proiect',description:'Materiale planificate și cantități.'},{title:'Consum și aprovizionare',description:'Mișcări și consum înregistrat pe proiect.'}]},
  'auto':{id:'auto',title:'Auto',group:'OPERAȚIUNI',description:'Administrarea parcului auto VALMEX. Interfața este pregătită; conectarea dispozitivelor și colectarea datelor vor fi implementate după testarea hardware.',contentHtml:`
    <section class="auto-intro"><div class="auto-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m5 11 1.7-4.3A2.5 2.5 0 0 1 9 5h6a2.5 2.5 0 0 1 2.3 1.7L19 11"/><path d="M3.5 11h17v6a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17Z"/><path d="M6.5 18.5V20m11-1.5V20M6.5 14.5h.1m11-.1h.1"/></svg></div><div><strong>VALMEX AUTO</strong><p>Control centralizat pentru automobile, deplasări, combustibil și costuri. Datele reale vor apărea după conectarea dispozitivelor.</p></div><span class="auto-state"><i></i>În pregătire</span></section>
    <section class="auto-kpis">
      <article class="auto-kpi"><small>Automobile înregistrate</small><b>—</b><span>Urmează configurarea parcului</span></article>
      <article class="auto-kpi"><small>În deplasare</small><b>—</b><span>Monitorizare GPS în etapa următoare</span></article>
      <article class="auto-kpi"><small>Alimentări de verificat</small><b>—</b><span>Comparare bon și nivel rezervor</span></article>
      <article class="auto-kpi"><small>Costuri auto</small><b>— MDL</b><span>Rapoarte după conectarea datelor</span></article>
    </section>
    <div class="auto-section-head"><div><h2>Module VALMEX AUTO</h2><p>Structura funcțională planificată</p></div><span>6 componente</span></div>
    <section class="auto-feature-grid">
      <article class="auto-feature"><span class="auto-feature-icon"><svg viewBox="0 0 24 24"><path d="M3 11h18v7H3zM5 11l2-5h10l2 5M6 18v2m12-2v2M6 14h.1m11.8 0h.1"/></svg></span><div><b>Parc auto</b><p>Fișa fiecărui automobil, model, an, număr de înmatriculare, rezervor și șoferi autorizați.</p></div><small>01</small></article>
      <article class="auto-feature"><span class="auto-feature-icon"><svg viewBox="0 0 24 24"><path d="M3 6.5 9 3l6 3.5 6-3.5v14L15 21l-6-3.5L3 21zM9 3v14.5M15 6.5V21"/></svg></span><div><b>Curse și GPS</b><p>Trasee, opriri, distanțe, locații și istoricul deplasărilor.</p></div><small>02</small></article>
      <article class="auto-feature"><span class="auto-feature-icon"><svg viewBox="0 0 24 24"><path d="M12 2.8v18.4M16.5 7.5c0-2-2-3.2-4.5-3.2S7.5 5.5 7.5 7.5 9 10.5 12 11s4.5 1.8 4.5 3.8-2 3.5-4.5 3.5-4.5-1.5-4.5-3.5"/></svg></span><div><b>Combustibil</b><p>Alimentări, bonuri, facturi și verificarea diferențelor față de nivelul rezervorului.</p></div><small>03</small></article>
      <article class="auto-feature"><span class="auto-feature-icon"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h4m-4 4h2m5-4h3m-3 4h3"/></svg></span><div><b>Date OBD-II</b><p>Viteză, kilometraj, turații și nivel combustibil, în funcție de compatibilitatea automobilului.</p></div><small>04</small></article>
      <article class="auto-feature"><span class="auto-feature-icon"><svg viewBox="0 0 24 24"><path d="M4 19.5h16M6 16l3.5-4 3 2 5.5-7"/><path d="M15.5 7H18v2.5"/></svg></span><div><b>Costuri și rapoarte</b><p>Consum estimat, cost per kilometru, cheltuieli și rapoarte pe automobil.</p></div><small>05</small></article>
      <article class="auto-feature"><span class="auto-feature-icon"><svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h4"/></svg></span><div><b>Mentenanță</b><p>Revizii, schimburi de ulei, filtre, reparații și termene de întreținere.</p></div><small>06</small></article>
    </section>
    <section class="auto-bottom-grid">
      <article class="auto-panel"><div class="auto-section-head"><div><h2>Parcul auto</h2><p>Automobilele vor fi afișate aici</p></div><span class="auto-count">0 automobile</span></div><div class="auto-empty"><div class="auto-empty-car"><svg viewBox="0 0 24 24"><path d="m5 11 1.7-4.3A2.5 2.5 0 0 1 9 5h6a2.5 2.5 0 0 1 2.3 1.7L19 11"/><path d="M3.5 11h17v6a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17Z"/><path d="M6.5 18.5V20m11-1.5V20"/></svg></div><b>Nu există automobile configurate</b><p>În această etapă este pregătită doar interfața. Înregistrarea automobilelor și conectarea la dispozitive vor fi activate ulterior.</p></div></article>
      <article class="auto-panel"><div class="auto-section-head"><div><h2>Activitate recentă</h2><p>Curse, alimentări și alerte</p></div><span class="auto-live-label">LIVE · ulterior</span></div><div class="auto-activity-empty"><span>—</span><div><b>Istoricul va apărea după conectare</b><p>Nu sunt încă disponibile date de la automobile.</p></div></div><div class="auto-activity-empty"><span>—</span><div><b>Alimentări și verificări</b><p>Bonurile și diferențele vor fi centralizate în acest panou.</p></div></div><div class="auto-activity-empty"><span>—</span><div><b>Alerte tehnice</b><p>Notificările vor fi configurate după testarea ESP32 și OBD-II.</p></div></div></article>
    </section>
    <p class="auto-disclaimer">MOD VIZUAL · Nu sunt conectate dispozitive, GPS, OBD-II sau date financiare. Valorile nu sunt simulate și nu reprezintă date reale.</p>
  `},

  'financiar':{id:'finance',title:'Financiar',group:'MANAGEMENT',description:'Urmărirea încasărilor, costurilor și rezultatelor proiectelor.',sections:[{title:'Încasări și avansuri',description:'Plăți înregistrate și solduri ale proiectelor.'},{title:'Costuri interne',description:'Materiale, lemn, manoperă, transport și cheltuieli.'},{title:'Rezultatul proiectului',description:'Marjă și profit, accesibile doar utilizatorilor autorizați.'}]},
  'garantii':{id:'warranties',title:'Garanții',group:'SERVICE',description:'Registrul garanțiilor și obligațiilor după finalizarea lucrărilor.',sections:[{title:'Garanții active',description:'Garanții asociate proiectelor finalizate.'},{title:'Termene și notificări',description:'Urmărirea termenelor și a obligațiilor.'},{title:'Istoric',description:'Evenimente și documente de garanție.'}]},
  'interventii':{id:'interventions',title:'Intervenții',group:'SERVICE',description:'Gestionarea solicitărilor de intervenție și service.',sections:[{title:'Solicitări noi',description:'Cereri de intervenție asociate clienților.'},{title:'Programare',description:'Responsabili, date și starea intervenției.'},{title:'Istoric intervenții',description:'Lucrări efectuate și documente.'}]},
  'rapoarte':{id:'reports',title:'Rapoarte și analiză',group:'MANAGEMENT',description:'Imagine de ansamblu asupra activității comerciale și operaționale.',sections:[{title:'Activitate comercială',description:'Solicitări, oferte și proiecte.'},{title:'Operațiuni',description:'Sarcini, pontaj și progresul lucrărilor.'},{title:'Financiar',description:'Indicatori financiari în limitele permisiunilor.'}]},
  'video-studio':{id:'video-studio',title:'VALMEX Video Studio',group:'MARKETING',description:'Studio pentru import HTML/ZIP, previzualizare, control temporal și export prin motorul proiectului.',contentHtml:`
    <style>
      .vs-hero{display:flex;align-items:center;gap:18px;padding:22px;background:linear-gradient(115deg,#171a22,#292d37);border-radius:14px;color:#fff;margin:4px 0 18px;box-shadow:0 8px 24px #1112}
      .vs-hero-mark{width:58px;height:58px;display:grid;place-items:center;flex:none;border-radius:15px;background:#e30613;color:#fff}
      .vs-hero-mark svg{width:32px;height:32px}.vs-hero h2{font-size:17px;margin:0 0 5px}.vs-hero p{font-size:11px;color:#c6cbd3;line-height:1.6;margin:0;max-width:680px}
      .vs-state{margin-left:auto;white-space:nowrap;padding:7px 11px;border-radius:30px;background:#fff4df;color:#946200;font-size:10px;font-weight:800}
      .vs-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 18px}
      .vs-card{background:#fff;border:1px solid #e8e8e8;border-radius:12px;padding:16px;min-width:0}
      .vs-card-head{display:flex;align-items:center;gap:10px;margin-bottom:9px}
      .vs-ico{width:36px;height:36px;display:grid;place-items:center;background:#fff0f0;color:#e30613;border-radius:10px;flex:none}
      .vs-ico svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
      .vs-card b{font-size:12px}.vs-card p{font-size:10px;color:#777;line-height:1.55;margin:0}
      .vs-files{background:#fff;border:1px solid #e8e8e8;border-radius:12px;overflow:hidden;margin-bottom:16px}
      .vs-files-head{padding:15px 17px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;gap:10px;align-items:center}
      .vs-files-head h3{font-size:13px;margin:0 0 4px}.vs-files-head p{font-size:10px;color:#888;margin:0}
      .vs-file{display:flex;align-items:center;gap:12px;padding:12px 17px;border-bottom:1px solid #f0f0f0}
      .vs-file:last-child{border-bottom:0}.vs-file-icon{width:32px;height:32px;border-radius:8px;background:#f2f4f7;color:#475467;display:grid;place-items:center;flex:none}
      .vs-file-icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
      .vs-file-info{min-width:0;flex:1}.vs-file-info b{display:block;font-size:11px}.vs-file-info small{display:block;font-size:10px;color:#888;margin-top:3px}
      .vs-file-state{font-size:9px;color:#946200;background:#fff4df;padding:5px 8px;border-radius:20px;white-space:nowrap}
      .vs-path{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:12px 14px;border:1px dashed #d6d9df;border-radius:10px;background:#fafbfc;font:11px ui-monospace,monospace;color:#333;overflow-wrap:anywhere}
      .vs-path button{border:1px solid #ddd;background:#fff;border-radius:7px;padding:7px 9px;font:inherit;cursor:pointer}
      .vs-note{font-size:10px;line-height:1.6;color:#777;margin:10px 0 0}
      .vs-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.vs-btn{display:inline-flex;align-items:center;gap:8px;padding:10px 13px;border-radius:8px;border:1px solid #ddd;background:#fff;color:#333;text-decoration:none;font-size:11px;font-weight:700}
      .vs-btn.primary{background:#e30613;border-color:#e30613;color:#fff}.vs-btn.disabled{opacity:.48;pointer-events:none}
      @media(max-width:900px){.vs-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:560px){.vs-hero{align-items:flex-start;flex-wrap:wrap;padding:16px}.vs-state{margin-left:0}.vs-grid{grid-template-columns:1fr}.vs-file{padding:11px 12px}.vs-files-head{align-items:flex-start;flex-direction:column}}
    </style>
    <section class="vs-hero">
      <div class="vs-hero-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v13H3zM3 7l4-4 4 4 4-4 4 4 2-4"/></svg></div>
      <div><h2>VALMEX VIDEO STUDIO</h2><p>Aplicația VALMEX VIDEO STUDIO este încărcată. Poți importa proiecte HTML/ZIP, organiza materiale și verifica proiecte într-o previzualizare izolată.</p></div>
      <span class="vs-state">APLICAȚIE ÎNCĂRCATĂ</span>
    </section>
    <section class="vs-grid">
      <article class="vs-card"><div class="vs-card-head"><span class="vs-ico"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM8 5V3h8v2M8 9h8M8 13h5"/></svg></span><b>Proiect principal</b></div><p>index.html – aplicația principală este încărcată și referă resursele assets/app.js și assets/app.css.</p></article>
      <article class="vs-card"><div class="vs-card-head"><span class="vs-ico"><svg viewBox="0 0 24 24"><path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="m3 12 9 4 9-4M3 17l9 4 9-4"/></svg></span><b>Resurse grafice</b></div><p>assets/ – app.js și app.css sunt încărcate. Director pregătit pentru resurse suplimentare.</p></article>
      <article class="vs-card"><div class="vs-card-head"><span class="vs-ico"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h5M8 17h8"/></svg></span><b>Exemple și ghid</b></div><p>exemple/ – proiectul demonstrativ valmex_film_v2.html este încărcat. CITESTE.md conține ghidul.</p></article>
      <article class="vs-card"><div class="vs-card-head"><span class="vs-ico"><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 19v2h16v-2"/></svg></span><b>Previzualizare și export</b></div><p>Control temporal pentru proiectele cu timeline detectabil. Exportul central funcționează când HTML-ul include propriul recorder video compatibil.</p></article>
    </section>
    <section class="vs-files">
      <div class="vs-files-head"><div><h3>Fișiere detectate în GitHub</h3><p>Structura aplicației și proiectul demonstrativ au fost găsite pe ramura main.</p></div><span class="vs-state">DETECTATE</span></div>
      <div class="vs-file"><span class="vs-file-icon"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM8 5V3h8v2"/></svg></span><div class="vs-file-info"><b>index.html</b><small>Aplicația principală VALMEX VIDEO STUDIO</small></div><span class="vs-file-state">Încărcat</span></div>
      <div class="vs-file"><span class="vs-file-icon"><svg viewBox="0 0 24 24"><path d="M3 7h18v13H3zM3 7l4-4 4 4 4-4 4 4 2-4"/></svg></span><div class="vs-file-info"><b>assets/</b><small>app.js · app.css</small></div><span class="vs-file-state">Încărcat</span></div>
      <div class="vs-file"><span class="vs-file-icon"><svg viewBox="0 0 24 24"><path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="m3 12 9 4 9-4M3 17l9 4 9-4"/></svg></span><div class="vs-file-info"><b>exemple/</b><small>valmex_film_v2.html</small></div><span class="vs-file-state">Încărcat</span></div>
      <div class="vs-file"><span class="vs-file-icon"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7M9 16h7"/></svg></span><div class="vs-file-info"><b>CITESTE.md</b><small>Instrucțiuni de instalare și utilizare</small></div><span class="vs-file-state">Încărcat</span></div>
    </section>
    <div class="vs-path"><span>Crm/video-studio/</span><button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('Crm/video-studio/').then(()=>this.textContent='Copiat')">Copiază calea</button></div>
    <p class="vs-note">Structura aplicației este prezentă în GitHub. Pentru proiecte noi, păstrează fișierele și căile relative în Crm/video-studio/. Nu încărca fișiere în rădăcina CRM.</p>
    <div class="vs-actions"><a class="vs-btn primary" href="https://github.com/totulshopmd-dotcom/valmex-site/tree/main/Crm/video-studio/" target="_blank" rel="noopener">Deschide directorul în GitHub ↗</a><a class="vs-btn primary" href="video-studio/index.html" target="_blank" rel="noopener">Deschide Video Studio ↗</a></div>
  `},
  'setari':{id:'settings',title:'Configurări',group:'ADMINISTRARE',description:'Configurările generale ale platformei VALMEX.',sections:[{title:'Configurări generale',description:'Preferințe comune ale aplicației.'},{title:'Utilizatori și acces',description:'Legături către administrarea conturilor și permisiunilor.'},{title:'Integrări',description:'Starea conexiunilor externe, fără afișarea secretelor.'}]},
  'audit':{id:'audit',title:'Jurnal de audit',group:'ADMINISTRARE',description:'Trasabilitatea operațiunilor importante din platformă.',sections:[{title:'Acțiuni recente',description:'Cine, ce și când a modificat.'},{title:'Evenimente de securitate',description:'Autentificări și schimbări de acces.'},{title:'Export audit',description:'Export controlat în funcție de permisiuni.'}]}
 };
 const key=location.pathname.split('/').pop().replace(/\.(html|htm)$/i,'');
 const cfg=configs[key];
 if(cfg&&w.VALMEX_APP_SHELL){
  const root=document.getElementById('valmexApp');
  let settled=false;
  const timer=setTimeout(function(){if(!settled&&root){root.innerHTML='<div style="padding:24px;font:14px Arial;color:#9b1c31"><h2>Pornirea CRM a depășit timpul de așteptare</h2><p>Modulul a fost identificat ('+key+'), dar procesul de autentificare sau montare nu a răspuns.</p><p>Reîncarcă o dată. Dacă persistă, această diagnoză confirmă că problema este în inițializarea CRM, nu în catalogul materialelor.</p></div>'; }},10000);
  Promise.resolve(w.VALMEX_APP_SHELL.mount(cfg)).then(function(){settled=true;clearTimeout(timer);}).catch(function(e){settled=true;clearTimeout(timer);if(root)root.innerHTML='<div style="padding:24px;color:#b00020"><b>Eroare pornire modul:</b> '+String(e&&e.message||e)+'</div>';});
 } else if(cfg){const root=document.getElementById('valmexApp');if(root)root.innerHTML='<div style="padding:24px;color:#b00020">App Shell nu este disponibil. Verifică încărcarea components/app-shell.js.</div>';}
})(window);
