/* VALMEX – meniu mobil cu submeniuri persistente */
(function(){
 'use strict';
 var header=document.getElementById('mainHeader'); if(!header) return;
 var nav=document.getElementById('nav');
 header.querySelectorAll('.dd>.dd-t').forEach(function(link){
   link.setAttribute('aria-haspopup','true'); link.setAttribute('aria-expanded','false');
   link.addEventListener('click',function(e){
     // „Servicii” și „Calculatoare” sunt declanșatoare de submeniu, nu linkuri de navigare.
     e.preventDefault(); e.stopPropagation();
     if(window.matchMedia('(max-width: 900px)').matches){
       var item=link.parentElement,was=item.classList.contains('open');
       header.querySelectorAll('.dd.open').forEach(function(x){x.classList.remove('open');var t=x.querySelector('.dd-t');if(t)t.setAttribute('aria-expanded','false')});
       if(!was){item.classList.add('open');link.setAttribute('aria-expanded','true')}
     }
   });
 });
 header.querySelectorAll('.dd-m a').forEach(function(link){link.addEventListener('click',function(){if(nav)nav.classList.remove('open');header.querySelectorAll('.dd.open').forEach(function(x){x.classList.remove('open');var t=x.querySelector('.dd-t');if(t)t.setAttribute('aria-expanded','false')})})});
})();

/* VALMEX RO/RU language routing + SEO alternates */
(function(){
 'use strict';
 var RU_PATHS=[
  '/', '/index.html','/acoperis.html','/fatade.html','/amk.html','/rate.html',
  '/project.html','/proiecte.html','/produse.html','/blog.html','/despre.html','/contact.html',
  '/calculator-acoperis.html','/calculator-fatada.html','/calculator-amk.html',
  '/politica-confidentialitate.html',
  '/blog/gard-telenesti-de-la-concept-la-realizare.html',
  '/blog/etapele-montarii-acoperisului-tigla-metalica.html',
  '/blog/cum-sa-alegi-tigla-metalica.html','/blog/fatade-decorative-moldova.html',
  '/blog/panouri-amk-moldova.html','/blog/cat-dureaza-acoperis-metalic.html',
  '/blog/cum-alegi-culoarea-fatadei.html'
 ];
 var path=location.pathname.replace(/\/+$/,'')||'/';
 var isRu=path==='/ru'||path.indexOf('/ru/')===0;
 var base=isRu?(path.replace(/^\/ru(?=\/|$)/,'')||'/'):path;
 if(base==='/index.html') base='/';
 var hasRu=RU_PATHS.indexOf(base)!==-1;
 var roUrl='https://valmex.md'+(base==='/'?'/':base);
 var ruUrl='https://valmex.md/ru'+(base==='/'?'/':base);
 // Avoid exposing a dead Russian link for a page that has no translated counterpart.
 var header=document.getElementById('mainHeader');
 if(header && !header.querySelector('.valmex-language-switch')){
  var wrap=document.createElement('div');
  wrap.className='valmex-language-switch';
  wrap.setAttribute('role','group');
  wrap.setAttribute('aria-label',isRu?'Выбор языка':'Selectarea limbii');
  wrap.innerHTML='<a href="'+roUrl+'"'+(!isRu?' aria-current="page"':'')+'>RO</a><a href="'+ruUrl+'"'+(isRu?' aria-current="page"':'')+' '+(!hasRu&&!isRu?'aria-disabled="true"':'')+'>RU</a>';
  // Keep the language switch immediately after the main navigation and before the account control.
  // site-auth.js inserts the account before .header-cta, so use that stable anchor when available.
  var account=header.querySelector('.valmex-account,[data-valmex-account]');
  var cta=header.querySelector('.header-cta');
  var menu=header.querySelector('#menu,.menu');
  var anchor=account||cta||menu;
  if(anchor && anchor.parentNode===header) header.insertBefore(wrap,anchor);
  else header.appendChild(wrap);
 }
 if(hasRu){
  [['ro-MD',roUrl],['ru-MD',ruUrl],['x-default',roUrl]].forEach(function(item){
   var old=document.head.querySelector('link[hreflang="'+item[0]+'"]');
   if(!old){var l=document.createElement('link');l.rel='alternate';l.hreflang=item[0];l.href=item[1];document.head.appendChild(l)}
  });
 }
 var style=document.createElement('style');
 style.textContent='.valmex-language-switch{display:flex!important;align-items:center;gap:2px;flex:0 0 auto;margin-left:10px;padding:3px;border:1px solid #e0e3e8;border-radius:999px;background:#fff;white-space:nowrap;z-index:1100}.valmex-language-switch a{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:29px;padding:0 8px;border-radius:999px;color:#363b44!important;font:800 11px/1 Arial,sans-serif!important;letter-spacing:.04em;text-decoration:none!important}.valmex-language-switch a[aria-current=page]{background:#e30613;color:#fff!important}.valmex-language-switch a[aria-disabled=true]{opacity:.45;pointer-events:none}@media(max-width:900px){.valmex-language-switch{margin-left:auto;margin-right:8px}.valmex-language-switch a{min-width:32px;height:30px}}';
 document.head.appendChild(style);
})();
