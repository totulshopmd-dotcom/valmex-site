/* VALMEX unified consent: analytics + Auto Lead Tracker + native Web Push opt-in. */
(function(){
 'use strict';
 var KEY='valmexCookieConsentV2',PUSH='valmexPushConsentV2';
 function choice(){try{return localStorage.getItem(KEY)}catch(e){return null}}
 function save(v){try{localStorage.setItem(KEY,v);localStorage.setItem(PUSH,v==='accepted'?'accepted':'rejected')}catch(e){}}
 function render(){
  if(choice())return;if(document.querySelector('.valmex-consent'))return;
  var box=document.createElement('aside');box.className='valmex-consent';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Consimțământ și notificări');
  box.innerHTML='<strong>Confidențialitate și notificări VALMEX</strong><p>Cookie-urile tehnice sunt necesare pentru funcționarea site-ului. Dacă accepți, ne permiți să analizăm interacțiunile cu paginile și calculatoarele prin Auto Lead Tracker, pentru a înțelege interesul față de serviciile VALMEX, și să solicităm activarea notificărilor pe acest dispozitiv. Notificările pot fi dezactivate din setările browserului sau dispozitivului. Alegerea ta este salvată.</p><div class="valmex-consent-actions"><button type="button" data-choice="rejected">Refuz</button><button type="button" class="primary" data-choice="accepted">Accept</button></div>';
  document.body.appendChild(box);
  box.querySelectorAll('[data-choice]').forEach(function(b){b.addEventListener('click',function(){var v=b.getAttribute('data-choice');save(v);box.remove();document.dispatchEvent(new CustomEvent(v==='accepted'?'valmex:consent-accepted':'valmex:consent-rejected'));})});
 }
 var st=document.createElement('style');st.textContent='.valmex-consent{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:760px;margin:0 auto;background:#fff;color:#222;border:1px solid #ddd;border-top:3px solid #e30613;border-radius:14px;padding:18px 20px;box-shadow:0 15px 45px #0003;font:14px/1.55 system-ui,Arial}.valmex-consent strong{display:block;font-size:16px;margin-bottom:6px}.valmex-consent p{margin:0 0 14px;color:#51545a}.valmex-consent-actions{display:flex;justify-content:flex-end;gap:10px}.valmex-consent-actions button{border:1px solid #ccc;background:#fff;color:#222;padding:11px 20px;border-radius:8px;font-weight:700;cursor:pointer}.valmex-consent-actions button.primary{background:#e30613;color:#fff;border-color:#e30613}@media(max-width:480px){.valmex-consent{padding:14px;font-size:13px}.valmex-consent-actions button{flex:1}}';document.head.appendChild(st);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render);else render();
 window.ValmexCookieSettings={reset:function(){try{localStorage.removeItem(KEY);localStorage.removeItem(PUSH)}catch(e){}location.reload()},choice:choice};
})();