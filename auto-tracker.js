/* VALMEX Auto Lead Tracker — uses unified privacy consent */
(()=>{"use strict";
const CONSENT="valmexCookieConsentV2",KEY="valmex_auto_tracker_visitor_v1";
const accepted=()=>localStorage.getItem(CONSENT)==="accepted";
const segForPath=()=>{const p=location.pathname.toLowerCase();
 if(/calculator-acoperis|acoperis/.test(p))return "acoperis";
 if(/calculator-fatada|fatade/.test(p))return "fatada";
 if(/calculator-amk|amk/.test(p))return "amk";
 if(/gard|porti/.test(p))return "garduri_porti";
 if(/pavaj/.test(p))return "pavaje";
 if(/rate|finant/.test(p))return p.includes("acoperis")?"acoperis_rate":p.includes("fatade")?"fatada_rate":"general";
 if(/proiect|project/.test(p))return "exterior_complet";return "general"};
const eventForPath=()=>location.pathname.toLowerCase().includes("calculator")?"calculator_use":(/proiect|project/i.test(location.pathname)?"project_view":"page_view");
const getKey=()=>{let k=localStorage.getItem(KEY);if(!k){k=crypto.randomUUID();localStorage.setItem(KEY,k)}return k};
function send(event,segment){if(!accepted())return;fetch("https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-auto-tracker-event",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({visitor_key:getKey(),event_key:event,segment_key:segment||segForPath(),consent:true,source_url:location.href,path:location.pathname,referrer:document.referrer||null}),keepalive:true}).catch(()=>{})}
function start(){if(!accepted())return;send(eventForPath(),segForPath());try{const k=getKey(),seen=localStorage.getItem("valmex_auto_tracker_seen_v1");if(seen){send("repeat_visit",segForPath());}localStorage.setItem("valmex_auto_tracker_seen_v1",String(Date.now()));}catch(_){} }
document.addEventListener("valmex:consent-accepted",start);
document.addEventListener("click",e=>{if(!accepted())return;const t=e.target.closest("a,button");if(!t)return;const s=(t.innerText+" "+t.getAttribute("href")+" "+t.id+" "+t.className).toLowerCase();let ev=null,seg=segForPath();
 if(/rate|finant|microinvest|credit/.test(s)){ev="finance_view";if(/fatad/.test(s))seg="fatada_rate";else if(/acoper/.test(s))seg="acoperis_rate";}
 else if(/calculator|calculeaza|calculează|estimare/.test(s))ev="calculator_use";
 else if(/proiect/.test(s))ev="project_view";
 else if(/formular|oferta|solicit|contact/.test(s))ev="form_open";
 else if(/chat/.test(s))ev="chat_start";
 if(ev)send(ev,seg);
});
document.addEventListener("submit",e=>{if(!accepted())return;const f=e.target;if(!(f instanceof HTMLFormElement))return;send("lead_submit",segForPath());},true);
start();
})();