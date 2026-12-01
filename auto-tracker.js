/* VALMEX Auto Lead Tracker — consent-gated interest signals */
(()=>{"use strict";
const CONSENT="valmex_auto_tracker_consent_v1",KEY="valmex_auto_tracker_visitor_v1";
const segForPath=()=>{const p=(location.pathname+location.search).toLowerCase();
 if(/calculator-acoperis|acoperis/.test(p))return "acoperis";
 if(/calculator-fatada|fatade/.test(p))return "fatada";
 if(/calculator-amk|amk/.test(p))return "amk";
 if(/gard|porti/.test(p))return "garduri-porti";
 if(/pavaj/.test(p))return "pavaje";
 if(/rate|finant/.test(p))return p.includes("acoperis")?"acoperis-rate":p.includes("fatade")?"fatada-rate":"general";
 if(/proiect|project/.test(p))return "exterior-complet";
 return "general"};
const eventForPath=()=>location.pathname.toLowerCase().includes("calculator")?"calculator_use":(/proiect|project/i.test(location.pathname)?"project_view":"page_view");
const getKey=()=>{let k=localStorage.getItem(KEY);if(!k){k=crypto.randomUUID();localStorage.setItem(KEY,k)}return k};
function send(event,segment){if(localStorage.getItem(CONSENT)!=="yes")return;fetch("https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-auto-tracker-event",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({visitor_key:getKey(),event_key:event,segment_key:segment||segForPath(),consent:true,source_url:location.href,path:location.pathname})}).catch(()=>{})}
function banner(){if(localStorage.getItem(CONSENT))return;const el=document.createElement("aside");el.id="valmexTrackerConsent";el.style.cssText="position:fixed;z-index:99999;bottom:12px;left:12px;right:12px;max-width:680px;margin:auto;background:#171717;color:#fff;padding:16px;border-radius:14px;box-shadow:0 8px 35px #0005;font:14px/1.45 Arial";
el.innerHTML='<div style="font-weight:700;margin-bottom:6px">Notificări și recomandări VALMEX</div><div style="margin-bottom:12px">Dacă accepți, VALMEX poate reține interesul pentru servicii și poate folosi acest lucru pentru notificări Web Push relevante. Poți retrage acordul ulterior. Nu colectăm numele sau telefonul prin acest tracker.</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="vltAccept" style="background:#e30613;color:white;border:0;padding:10px 15px;border-radius:9px;font-weight:bold">Accept</button><button id="vltReject" style="background:#444;color:white;border:0;padding:10px 15px;border-radius:9px">Refuz</button><a href="/confidentialitate.html" style="color:#fff;align-self:center">Confidențialitate</a></div>';
document.body.appendChild(el);el.querySelector("#vltAccept").onclick=()=>{localStorage.setItem(CONSENT,"yes");el.remove();send(eventForPath(),segForPath())};el.querySelector("#vltReject").onclick=()=>{localStorage.setItem(CONSENT,"no");el.remove()};
}
banner();if(localStorage.getItem(CONSENT)==="yes")send(eventForPath(),segForPath());
document.addEventListener("click",e=>{const t=e.target.closest("a,button");if(!t)return;const s=(t.innerText+" "+t.getAttribute("href")+" "+t.id+" "+t.className).toLowerCase();let ev=null,seg=segForPath();
 if(/rate|finant|microinvest|credit/.test(s)){ev="finance_view";if(/fatad/.test(s))seg="fatada-rate";else if(/acoper/.test(s))seg="acoperis-rate";}
 else if(/calculator|calculeaza|calculează|estimare/.test(s))ev="calculator_use";
 else if(/proiect/.test(s))ev="project_view";
 else if(/formular|oferta|solicit|contact/.test(s))ev="form_open";
 else if(/chat/.test(s))ev="chat_start";
 if(ev)send(ev,seg);
});
})();
