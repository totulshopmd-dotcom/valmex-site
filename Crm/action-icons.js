(()=>{'use strict';
if(window.__vmxActionIcons)return;window.__vmxActionIcons=true;
const icons={
'proiect':'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 10h18"/>' ,
'deschide':'<path d="M14 3h7v7M10 14 21 3"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/>',
'editeaza':'<path d="m15 5 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15z"/>',
'sterge':'<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
'adauga':'<path d="M12 5v14M5 12h14"/>',
'accepta':'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/>',
'anuleaza':'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
'print':'<path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
'pdf':'<path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 16h2a1.5 1.5 0 0 0 0-3H8v5m5-5v5h1a2.5 2.5 0 0 0 0-5h-1"/>',
'telefon':'<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 1.9L8.1 11a16 16 0 0 0 5 5l1.6-1.9a2 2 0 0 1 2-.6l2.8.5a2 2 0 0 1 1.5 1.9Z"/>',
'reamintire':'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
'refresh':'<path d="M4.9 10.1A7.7 7.7 0 0 1 17.1 6.2"/><path d="M19.1 13.9A7.7 7.7 0 0 1 6.9 17.8"/><path class="vmx-refresh-head" d="M15.4 4.5 20.1 6.7 16.2 9.7Z"/><path class="vmx-refresh-head" d="M8.6 19.5 3.9 17.3 7.8 14.3Z"/>',
'client':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M17 14c2.5.7 4 2.5 4.5 5"/>',
'file':'<path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6m-6 4h6"/>',
'payment':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/>',
'search':'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>'
};
function iconFor(label){
 const t=label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/sterge|elimina|arhiveaza/.test(t))return 'sterge';
 if(/demarcheaza|anuleaza|inchide/.test(t))return 'anuleaza';
 if(/marcheaza acceptata|accepta|confirma/.test(t))return 'accepta';
 if(/editeaza|modifica/.test(t))return 'editeaza';
 if(/print|tipareste/.test(t))return 'print';
 if(/pdf|descarca/.test(t))return 'pdf';
 if(/suna|apeleaza|telefon/.test(t))return 'telefon';
 if(/reamintire|notific/.test(t))return 'reamintire';
 if(/reincarca|actualizeaza|refresh/.test(t))return 'refresh';
 if(/client/.test(t))return 'client';
 if(/document|oferta|contract|certificat|fisier/.test(t))return 'file';
 if(/plata|achitare|factura/.test(t))return 'payment';
 if(/deschide.*proiect|proiect.*deschide/.test(t))return 'proiect';
 if(/proiect/.test(t))return 'proiect';
 if(/deschide|vezi|detalii|acces/.test(t))return 'deschide';
 if(/adauga|creeaza|nou/.test(t))return 'adauga';
 if(/cauta|cauta/.test(t))return 'search';
 return null;
}
function enhance(root=document){
 root.querySelectorAll('button,a.action,a.open-file,[role=button]').forEach(el=>{
  if(el.id==='dashboard-module-close'||el.matches('.close,.modal-close,[data-close],.vm-close,[aria-label*=close i],[aria-label*=închide i]'))return;
  if(el.matches('button.vmx-refresh-button')){
   // Butonul de actualizare folosește exclusiv pictograma oficială aleasă pentru VALMEX.
   el.querySelectorAll('svg').forEach(node=>{if(!node.classList.contains('vmx-refresh-icon'))node.remove();});
   let refreshIcon=el.querySelector('svg.vmx-refresh-icon');
   if(!refreshIcon){refreshIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');refreshIcon.classList.add('vmx-refresh-icon');el.prepend(refreshIcon);}
   refreshIcon.setAttribute('viewBox','0 0 24 24');refreshIcon.setAttribute('aria-hidden','true');refreshIcon.setAttribute('focusable','false');if(refreshIcon.dataset.vmxRefreshIconVersion!=='variant-1-pro-v2'){refreshIcon.innerHTML=icons.refresh;refreshIcon.dataset.vmxRefreshIconVersion='variant-1-pro-v2';}
   el.querySelectorAll('.vmx-action-icon').forEach(node=>node.remove());
   el.dataset.vmxIconDone='1';return;
  }
  // Dashboard cards receive their own dedicated SVG headings. They are also role=button for keyboard access; do not decorate the whole card with a second generic action icon.\n  if(el.closest('#dashboard-full-mockup')&&el.matches('.mock-card,.mock-revenue-panel,.mock-clients-chart,.mock-pipeline,.mock-categories,.mock-calendar,.mock-tasks,.mock-offers,.mock-activity,.mock-shortcuts'))return;\n  if(el.dataset.vmxIconDone||el.classList.contains('offer-menu-item')||el.querySelector('img,svg,.offer-social-icon'))return;
  const label=(el.getAttribute('aria-label')||el.innerText||el.textContent||'').trim();
  if(!label)return;
  // Butoanele care au deja semnul + în text nu primesc încă o pictogramă de adăugare.
  if(/^[+＋﹢✚✛]\s*/u.test(label))return;
  const key=iconFor(label);if(!key)return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('vmx-action-icon');
  svg.innerHTML=icons[key];
  el.prepend(svg);el.classList.add('vmx-has-icon');el.dataset.vmxIconDone='1';
  if(/sterge|demarcheaza|anuleaza/.test(label.toLowerCase()))el.classList.add('vmx-icon-danger');
  else if(/acceptata|confirm/.test(label.toLowerCase()))el.classList.add('vmx-icon-success');
 });
}
const style=document.createElement('style');style.id='vmx-action-icon-system';style.textContent=`
.vmx-has-icon{display:inline-flex!important;align-items:center!important;justify-content:center;gap:8px!important}
.vmx-action-icon{width:17px!important;height:17px!important;flex:0 0 17px!important;fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;stroke-linecap:round!important;stroke-linejoin:round!important;vertical-align:middle}
.offer-menu-item.vmx-has-icon{justify-content:flex-start!important;padding:11px 12px!important}
.vmx-icon-danger{color:#b42318!important}
.vmx-icon-success{color:#137a3d!important}
.project-actions .vmx-has-icon{white-space:normal!important}
@media(max-width:600px){.vmx-action-icon{width:16px!important;height:16px!important;flex-basis:16px!important}}
`;document.head.appendChild(style);
enhance();const observer=new MutationObserver(()=>enhance());observer.observe(document.body,{childList:true,subtree:true});
})();