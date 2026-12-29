/* VALMEX CRM – centralized modal stack
 * Keeps the previous CRM view alive while opening child modules above it.
 */
(()=> {
 'use strict';
 const overlay=document.getElementById('dashboard-module-overlay');
 const wrap=document.getElementById('dashboard-module-frame-wrap');
 const firstFrame=document.getElementById('dashboard-module-frame');
 const title=document.getElementById('dashboard-module-title');
 const loading=document.getElementById('dashboard-module-loading');
 const closeButton=document.getElementById('dashboard-module-close');
 if(!overlay||!wrap||!firstFrame||!title||!loading||!closeButton||window.__VALMEX_MODAL_STACK__)return;
 window.__VALMEX_MODAL_STACK__=true;

 const moduleNames={
  'clienti.html':'Clienți și solicitări','oferte.html':'Oferte','proiecte.html':'Proiecte',
  'sarcini.html':'Sarcini și termene','calendar.html':'Calendar VALMEX','chat.html':'Chat VALMEX','lead-tracker.html':'Solicitări website',
  'calculator-live.html':'Calculator LIVE','rapoarte.html':'Rapoarte și analiză',
  'financiar.html':'Financiar','materiale.html':'Materiale și aprovizionare',
  'pontaj.html':'Pontaj','garantii.html':'Garanții',
  'interventii.html':'Intervenții','fisa-proiect.html':'Fișa proiectului',
  'angajati.html':'Angajați','setari.html':'Configurări','audit.html':'Jurnal de audit',
  'admin.html':'CMS Website','native-push-admin.html':'Notificări website',
  'auto-lead-tracker.html':'Auto Lead Tracker','index.html':'Telefonie'
 };
 const stack=[];
 let previousFocus=null;
 let historySeq=0;
 const pendingHistoryBacks=[];
 const isCrmUrl=u=>u.origin===location.origin&&u.pathname.toLowerCase().includes('/crm/')&&u.pathname.toLowerCase().endsWith('.html');
 function routeKey(url){const u=new URL(url.href);u.searchParams.delete('popup');const file=u.pathname.split('/').pop().toLowerCase();if(file==='oferte.html'||file==='fisa-proiect.html'||file==='calculator-live.html'||file==='garantii.html')u.searchParams.set('document_center','20261213-flow17');
  if(file==='calculator-live.html')u.searchParams.set('ui_version','20261223-offer-handoff1');u.hash='';u.searchParams.sort();return u.origin+u.pathname.toLowerCase()+'?'+u.searchParams.toString();}
 function activateExisting(index){
  const entry=stack[index];if(!entry)return false;
  const dirtyChildren=stack.slice(index+1).some(x=>x.dirty);
  if(dirtyChildren&&!confirm('Există modificări nesalvate într-o fereastră deschisă peste aceasta. Revii la fereastra existentă și renunți la modificările nesalvate?'))return true;
  stack.slice(index+1).forEach(x=>{x.frame.onload=null;x.frame.src='about:blank';if(x.frame!==firstFrame)x.frame.remove()});
  stack.splice(index+1);
  stack.forEach((x,i)=>{x.frame.style.display='block';x.frame.style.inset='0';x.frame.style.width='100%';x.frame.style.height='100%';x.frame.style.borderRadius='0';x.frame.style.boxShadow='none';x.frame.style.zIndex=String(i+1);x.frame.style.filter=i===index?'none':'brightness(.58)';x.frame.style.transform=i===index?'none':'scale(.975)';x.frame.style.pointerEvents=i===index?'auto':'none'});
  entry.frame.style.display='block';entry.frame.style.filter='none';entry.frame.style.transform='none';entry.frame.style.pointerEvents='auto';
  entry.historyKey='vmx-modal-'+(++historySeq);try{history.replaceState({valmexModalStack:true,depth:stack.length,key:entry.historyKey},'','#crm-popup-'+stack.length+'-'+historySeq)}catch(e){}
  title.textContent=entry.label;loading.hidden=true;overlay.classList.add('is-open');overlay.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';closeButton.focus({preventScroll:true});
  return true;
 }

 function decorateFrame(entry){
  const f=entry.frame;
  try{
   const doc=f.contentDocument;
   if(!doc)return;
   if(!doc.getElementById('valmex-modal-stack-bridge')){
    const bridge=doc.createElement('script');
    bridge.id='valmex-modal-stack-bridge';
    bridge.textContent=`(()=> {
     if(window.__VALMEX_MODAL_BRIDGE__)return;window.__VALMEX_MODAL_BRIDGE__=true;
     const send=(type,extra={})=>{try{parent.postMessage({type,...extra},location.origin)}catch(e){}};
     window.VALMEX_OPEN_MODAL_MODULE=(url,label)=>{try{const u=new URL(url,location.href);if(u.origin===location.origin&&u.pathname.toLowerCase().includes('/crm/')&&u.pathname.toLowerCase().endsWith('.html'))send('VALMEX_MODAL_OPEN',{url:u.href,label:label||'Modul VALMEX'});else location.href=u.href}catch(e){console.error('VALMEX navigation:',e)}};
     document.addEventListener('click',e=>{
      if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      const a=e.target.closest&&e.target.closest('a[href]');
      if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
      let u;try{u=new URL(a.href,location.href)}catch{return}
      if(!u.pathname.toLowerCase().includes('/crm/')||!u.pathname.toLowerCase().endsWith('.html')||u.href===location.href)return;
      e.preventDefault();e.stopImmediatePropagation();
      send('VALMEX_MODAL_OPEN',{url:u.href,label:(a.querySelector('b')?.textContent||a.textContent||'').replace(/\s+/g,' ').trim()});
     },true);
     document.addEventListener('submit',e=>{
      const form=e.target;
      if(!(form instanceof HTMLFormElement))return;
      // Formularele CRM gestionate prin JavaScript (fără action explicit) trebuie
      // să ajungă la handlerul lor de submit; nu sunt navigări între module.
      const actionAttr=form.getAttribute('action');
      if(!actionAttr||actionAttr.trim()==='#')return;
      let u;try{u=new URL(actionAttr,location.href)}catch{return}
      if(u.href===location.href)return;
      if(u.origin===location.origin&&u.pathname.toLowerCase().includes('/crm/')&&u.pathname.toLowerCase().endsWith('.html')){
       e.preventDefault();e.stopImmediatePropagation();send('VALMEX_MODAL_OPEN',{url:u.href,label:form.dataset.moduleTitle||'Modul VALMEX'});
      }
     },true);
     document.addEventListener('input',e=>{if(e.target.closest('input,select,textarea,[contenteditable=true]'))send('VALMEX_MODAL_DIRTY',{dirty:true})},true);
     document.addEventListener('submit',()=>send('VALMEX_MODAL_DIRTY',{dirty:false}),true);
     document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();send('VALMEX_MODAL_CLOSE')}},true);
     const oldOpen=window.open;window.open=function(url){try{const u=new URL(url,location.href);if(u.origin===location.origin&&u.pathname.toLowerCase().includes('/crm/')){send('VALMEX_MODAL_OPEN',{url:u.href,label:'Modul VALMEX'});return null}}catch(e){}return oldOpen.apply(this,arguments)};
    })();`;
    (doc.head||doc.documentElement).appendChild(bridge);
   }
   // Aplică același buton X animat în fiecare modul CRM deschis în iframe.
   // Scriptul este încărcat o singură dată și nu modifică handler-ele de închidere.
   if(!doc.getElementById('vmx-global-close-motion-script')){
    const closeMotion=doc.createElement('script');
    closeMotion.id='vmx-global-close-motion-script';
    closeMotion.src=new URL('components/modal-close-motion.js?v=20261225-unified-x3',location.href).href;
    (doc.head||doc.documentElement).appendChild(closeMotion);
   }
   if(!doc.getElementById('dashboard-popup-content-only')){
    const style=doc.createElement('style');style.id='dashboard-popup-content-only';
    style.textContent='html,body{width:100%!important;max-width:100%!important;margin:0!important;padding:0!important;overflow-x:hidden!important}body{margin-left:0!important;padding-left:0!important}#vm-globalbar,#vm-nav-mobile-trigger,#vm-nav-shade,#vmSidebar,#vmShade,.vm-side,.vm-shade,.vm-top{display:none!important}main.wrap{display:block!important;width:100%!important;max-width:1300px!important;min-width:0!important;margin:0 auto!important;padding-left:clamp(12px,2.2vw,24px)!important;padding-right:clamp(12px,2.2vw,24px)!important}#valmexApp .vm-app{grid-template-columns:minmax(0,1fr)!important}#valmexApp .vm-main{width:100%!important;min-width:0!important;margin-left:0!important}#valmexApp .vm-content{width:100%!important;max-width:none!important;min-width:0!important;padding:24px!important}';
    const file=new URL(f.src).pathname.split('/').pop().toLowerCase();
    if(file==='clienti.html'){
     // Lățimea iframe-ului poate rămâne de desktop chiar când CRM-ul este deschis pe telefon.
     // Folosim lățimea ferestrei părinte și activăm explicit afișarea tip card.
     const syncClientViewport=()=>doc.documentElement.classList.toggle('vmx-client-mobile',window.innerWidth<=1000);
     syncClientViewport();
     window.addEventListener('resize',syncClientViewport,{passive:true});
     style.textContent+=`
      .vmx-client-mobile .tablebox{overflow:hidden!important}
      .vmx-client-mobile .table-scroll{width:100%!important;max-width:100%!important;overflow:visible!important}
      .vmx-client-mobile .table-scroll table{display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;table-layout:fixed!important}
      .vmx-client-mobile .table-scroll thead{display:none!important}
      .vmx-client-mobile .table-scroll tbody{display:flex!important;flex-direction:column!important;gap:14px!important;width:100%!important;max-width:100%!important;padding:12px!important;box-sizing:border-box!important}
      .vmx-client-mobile .table-scroll tbody tr{display:block!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important;padding:10px 13px!important;margin:0!important;border:1px solid #d7dee8!important;border-radius:14px!important;background:#fff!important;box-shadow:0 2px 8px rgba(25,35,50,.07)!important;overflow:hidden!important}
      .vmx-client-mobile .table-scroll tbody tr + tr{margin-top:0!important}
      .vmx-client-mobile .table-scroll tbody tr:last-child{border-bottom:1px solid #d7dee8!important}
      .vmx-client-mobile .table-scroll tbody td{display:grid!important;grid-template-columns:minmax(92px,34%) minmax(0,1fr)!important;gap:9px!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;padding:8px 0!important;border:0!important;border-bottom:1px solid #f0f1f3!important;font-size:13px!important;line-height:1.4!important;white-space:normal!important;overflow-wrap:anywhere!important}
      .vmx-client-mobile .table-scroll tbody td::before{content:attr(data-label)!important;display:block!important;font-size:10px!important;font-weight:700!important;letter-spacing:.35px!important;text-transform:uppercase!important;color:#7b818b!important}
      .vmx-client-mobile .table-scroll tbody td.client-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;padding-top:11px!important}
      .vmx-client-mobile .table-scroll tbody td.client-actions::before{grid-column:1/-1!important}
      .vmx-client-mobile .table-scroll tbody td.client-actions .action{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:100%!important;min-width:0!important;min-height:40px!important;padding:9px 7px!important;font-size:12px!important;white-space:normal!important}
      .vmx-client-mobile .table-scroll tbody td.client-actions .action[style*="border-color"]{grid-column:1/-1!important}
      .vmx-client-mobile .table-scroll tbody td.empty{display:block!important;padding:22px 10px!important;text-align:center!important}
      .vmx-client-mobile .table-scroll tbody td.empty::before{content:none!important}
      @media(max-width:380px){.vmx-client-mobile .table-scroll tbody tr{padding:9px 10px!important}.vmx-client-mobile .table-scroll tbody td{grid-template-columns:minmax(80px,32%) minmax(0,1fr)!important;gap:7px!important;font-size:12px!important}}
     `;
    }
    if(file==='oferte.html')style.textContent+='header.top{display:none!important}';
    if(file==='fisa-proiect.html')style.textContent+='html,html body,body{box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;padding:0!important;transform:none!important;left:0!important;overflow-x:hidden!important}main.wrap{position:relative!important;left:0!important;float:none!important;display:block!important;width:100%!important;min-width:0!important;max-width:1300px!important;margin:0 auto!important;padding-left:clamp(12px,2.2vw,24px)!important;padding-right:clamp(12px,2.2vw,24px)!important}';
    if(file==='index.html')style.textContent+='.phone-app .workspace{grid-template-columns:minmax(0,1fr)!important}.phone-app .sidebar{display:none!important}.phone-app .content{max-width:none!important;padding:22px 26px!important}.phone-app .topbar{padding:0 22px!important}';
    doc.head.appendChild(style);
   }
   if(stack[stack.length-1]===entry&&doc.title){const isCalendarEntry=entry.label==='Calendar VALMEX';title.textContent=isCalendarEntry?entry.label:(doc.title.replace(/^VALMEX(?: CRM)?\s*[–|:]\s*/i,'').trim()||entry.label);}
  }catch(err){console.warn('VALMEX popup bridge:',err)}
 }

 function createFrame(){
  const f=document.createElement('iframe');
  f.className='valmex-modal-stack-frame';f.title='Modul CRM VALMEX';f.loading='eager';f.referrerPolicy='same-origin';
  f.style.cssText='position:absolute;inset:14px;width:calc(100% - 28px);height:calc(100% - 28px);border:0;border-radius:16px;background:#f4f5f7;box-shadow:0 18px 55px rgba(0,0,0,.28);display:none;z-index:2';
  wrap.appendChild(f);return f;
 }
 function pushHistory(entry){try{entry.historyKey='vmx-modal-'+(++historySeq);history.pushState({valmexModalStack:true,depth:stack.length,key:entry.historyKey},'','#crm-popup-'+stack.length+'-'+historySeq)}catch(e){}}
 function openModule(url,label){
  if(!(url instanceof URL))url=new URL(url,location.href);
  if(!isCrmUrl(url))return;
  if(!stack.length)previousFocus=document.activeElement;
  const sidebar=document.getElementById('sidebar'),shade=document.querySelector('.dash-menu-shade'),menuButton=document.getElementById('menuBtn');
  if(sidebar)sidebar.classList.remove('open');if(shade)shade.classList.remove('on');
  if(menuButton){menuButton.classList.remove('dash-hidden');menuButton.setAttribute('aria-expanded','false')}
  const key=routeKey(url),existingIndex=stack.findIndex(x=>x.routeKey===key);
  if(existingIndex>=0){activateExisting(existingIndex);return;}
  const file=url.pathname.split('/').pop().toLowerCase();
  const isCalendarView=file==='sarcini.html'&&url.searchParams.get('view')==='calendar'&&url.searchParams.get('full')==='1';
  const entry={frame:stack.length?createFrame():firstFrame,label:isCalendarView?'Calendar VALMEX':(moduleNames[file]||label||'Modul VALMEX'),dirty:false,routeKey:key};
  stack.forEach((x,i)=>{x.frame.style.display='block';x.frame.style.inset='0';x.frame.style.width='100%';x.frame.style.height='100%';x.frame.style.borderRadius='0';x.frame.style.boxShadow='none';x.frame.style.zIndex=String(i+1);x.frame.style.filter='brightness(.58)';x.frame.style.transform='scale(.975)';x.frame.style.pointerEvents='none'});
  entry.frame.style.display='block';entry.frame.style.position='absolute';
  if(stack.length){entry.frame.style.inset='14px';entry.frame.style.width='calc(100% - 28px)';entry.frame.style.height='calc(100% - 28px)';entry.frame.style.borderRadius='16px';entry.frame.style.boxShadow='0 18px 55px rgba(0,0,0,.28)';entry.frame.style.zIndex=String(stack.length+1)}
  else{entry.frame.style.inset='0';entry.frame.style.width='100%';entry.frame.style.height='100%';entry.frame.style.borderRadius='0';entry.frame.style.boxShadow='none';entry.frame.style.zIndex='1'}
  entry.frame.style.filter='none';entry.frame.style.transform='none';entry.frame.style.pointerEvents='auto';
  stack.push(entry);pushHistory(entry);
  title.textContent=entry.label;loading.hidden=false;
  overlay.classList.add('is-open');overlay.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';
  const target=new URL(url.href);target.searchParams.set('popup','1');
  // Invalidă URL-ul iframe-ului Clienți pentru a evita reutilizarea unei pagini HTML vechi din cache.
  if(file==='clienti.html')target.searchParams.set('ui_version','20261222-client-parent-viewport3');
  if(file==='oferte.html')target.searchParams.set('ui_version','20261206-offer-unaccept-1');
  if(file==='oferte.html'||file==='fisa-proiect.html')target.searchParams.set('document_center','20261213-flow17');
  if(file==='calculator-live.html')target.searchParams.set('ui_version','20261223-offer-handoff1');
  if(file==='sarcini.html')target.searchParams.set('ui_version','20261229-task-calendar-fix2');
  if(file==='calendar.html')target.searchParams.set('ui_version','20261229-calendar-direct1');
  entry.frame.onload=()=>{loading.hidden=false;decorateFrame(entry);loading.hidden=true};
  entry.frame.src=target.href;closeButton.focus({preventScroll:true});
 }
 function closeTop(fromHistory=false,force=false){
  const entry=stack[stack.length-1];if(!entry)return;
  if(entry.dirty&&!force&&!confirm('Există modificări care pot fi nesalvate. Închideți această fereastră?')){if(fromHistory)pushHistory(entry);return false;}
  stack.pop();entry.frame.onload=null;entry.frame.src='about:blank';
  if(entry.frame!==firstFrame)entry.frame.remove();
  if(!fromHistory){const expected=stack.length?stack[stack.length-1].historyKey:null;pendingHistoryBacks.push(expected);try{history.back()}catch(e){pendingHistoryBacks.pop()}}
  const previous=stack[stack.length-1];
  if(previous){
   previous.frame.style.display='block';previous.frame.style.inset='0';previous.frame.style.width='100%';previous.frame.style.height='100%';previous.frame.style.borderRadius='0';previous.frame.style.boxShadow='none';previous.frame.style.zIndex=String(stack.length);previous.frame.style.filter='none';previous.frame.style.transform='none';previous.frame.style.pointerEvents='auto';title.textContent=previous.label;
   try{const doc=previous.frame.contentDocument;if(doc&&doc.title)title.textContent=doc.title.replace(/^VALMEX(?: CRM)?\s*[–|:]\s*/i,'').trim()||previous.label}catch(e){}
   loading.hidden=true;
  }else{
   overlay.classList.remove('is-open');overlay.setAttribute('aria-hidden','true');document.body.style.overflow='';
   firstFrame.src='about:blank';loading.hidden=true;
   if(previousFocus&&typeof previousFocus.focus==='function')previousFocus.focus({preventScroll:true});
  }
  return true;
 }
 closeButton.addEventListener('click',()=>closeTop(false));
 overlay.addEventListener('click',e=>{if(e.target===overlay)closeTop(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stack.length){e.preventDefault();closeTop(false)}});
 window.addEventListener('popstate',event=>{
  const state=event.state||{},key=state.valmexModalStack?state.key:null;
  if(pendingHistoryBacks.length){
   if(pendingHistoryBacks[0]===key){pendingHistoryBacks.shift();return;}
   pendingHistoryBacks.length=0;
  }
  const targetDepth=state.valmexModalStack?Math.max(0,Math.min(stack.length,Number(state.depth)||0)):0;
  while(stack.length>targetDepth){const before=stack.length;closeTop(true);if(stack.length===before)break;}
 });
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin)return;
  const entry=stack.find(x=>x.frame.contentWindow===event.source);if(!entry)return;
  const d=event.data||{};
  if(d.type==='VALMEX_MODAL_OPEN'&&d.url){try{openModule(new URL(d.url),d.label)}catch(e){}}
  else if(d.type==='VALMEX_MODAL_REPLACE'&&d.url&&entry===stack[stack.length-1]){
   try{
    const target=new URL(d.url,location.href);if(!isCrmUrl(target))return;
    const file=target.pathname.split('/').pop().toLowerCase();
    entry.label=moduleNames[file]||'Modul VALMEX';entry.dirty=false;entry.routeKey=routeKey(target);
    title.textContent=entry.label;loading.hidden=false;
    target.searchParams.set('popup','1');if(file==='oferte.html')target.searchParams.set('ui_version','20261206-offer-unaccept-1');
    target.searchParams.set('document_center','20261213-flow17');
    entry.frame.onload=()=>{loading.hidden=false;decorateFrame(entry);loading.hidden=true};
    entry.frame.src=target.href;
   }catch(e){console.error('VALMEX modal replace:',e)}
  }
  else if(d.type==='VALMEX_MODAL_CLOSE'){if(entry===stack[stack.length-1])closeTop(false)}
  else if(d.type==='VALMEX_MODAL_DIRTY'){entry.dirty=!!d.dirty}
  else if(d.type==='VALMEX_OPEN_PHONE'&&d.action==='dial'){
   const phone=String(d.phone||'').replace(/[^0-9+]/g,'');
   if(!/^\+?373[0-9]{8}$/.test(phone)&&!/^0[0-9]{8}$/.test(phone))return;
   const target=new URL('phone/index.html',location.href);target.searchParams.set('action','dial');target.searchParams.set('phone',phone);
   if(d.clientId)target.searchParams.set('client_id',String(d.clientId));if(d.offerId)target.searchParams.set('offer_id',String(d.offerId));
   openModule(target,'Telefonie');
  }
 });
 document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
  let u;try{u=new URL(a.href,location.href)}catch(e){return}
  if(!isCrmUrl(u)||u.pathname===location.pathname)return;
  if(u.pathname.toLowerCase().endsWith('/index.html')&&!u.pathname.toLowerCase().endsWith('/phone/index.html'))return;
  e.preventDefault();e.stopImmediatePropagation();openModule(u,a.querySelector('b')?.textContent||a.textContent.replace(/\s+/g,' ').trim());
 },true);
 // Expose a single navigation entry point for legacy CRM modules.
 window.VALMEX_OPEN_MODAL_MODULE=(url,label)=>openModule(new URL(url,location.href),label);
})();
