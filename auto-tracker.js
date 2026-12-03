/* VALMEX Auto Lead Tracker — consent-based visit and campaign attribution */
(()=>{"use strict";
const CONSENT="valmexCookieConsentV2";
const KEY="valmex_auto_tracker_visitor_v1";
const SEEN="valmex_auto_tracker_seen_v1";
const ATTR="valmex_auto_tracker_attribution_v1";
const FIRST_ATTR="valmex_auto_tracker_first_touch_v1";
const LAST_ATTR="valmex_auto_tracker_last_touch_v1";
const accepted=()=>{try{return localStorage.getItem(CONSENT)==="accepted"}catch(_){return false}};
const read=(k)=>{try{return localStorage.getItem(k)}catch(_){return null}};
const write=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
const segForPath=(path)=>{const p=String(path||location.pathname).toLowerCase();
 if(/calculator-acoperis|acoperis/.test(p))return "acoperis";
 if(/calculator-fatada|fatade/.test(p))return "fatada";
 if(/calculator-amk|amk/.test(p))return "amk";
 if(/gard|porti/.test(p))return "garduri_porti";
 if(/pavaj/.test(p))return "pavaje";
 if(/rate|finant/.test(p))return p.includes("acoperis")?"acoperis_rate":p.includes("fatade")?"fatada_rate":"general";
 if(/proiect|project/.test(p))return "exterior_complet";
 return "general";
};
const eventForPath=()=>location.pathname.toLowerCase().includes("calculator")?"calculator_use":(/proiect|project/i.test(location.pathname)?"project_view":(/acoperis|fatade|amk/i.test(location.pathname)?"category_view":"page_view"));
const getKey=()=>{let k=read(KEY);if(!k){k=(crypto.randomUUID?crypto.randomUUID():("v-"+Date.now()+"-"+Math.random().toString(36).slice(2)));write(KEY,k)}return k};
function captureAttribution(){
 const u=new URL(location.href),q=u.searchParams,keys=["utm_source","utm_medium","utm_campaign","utm_content","utm_term","gclid","fbclid","msclkid","ttclid","asset_id","campaign_id"],params={};
 keys.forEach(k=>{const v=q.get(k);if(v)params[k]=v});
 let first=null,last=null;
 try{first=JSON.parse(read(FIRST_ATTR)||"null")}catch(_){}
 try{last=JSON.parse(read(LAST_ATTR)||"null")}catch(_){}
 if(Object.keys(params).length){
  const touch={landing_url:location.href,entry_referrer:document.referrer||"",captured_at:new Date().toISOString(),params};
  if(!first){first=touch;write(FIRST_ATTR,JSON.stringify(touch))}
  last=touch;write(LAST_ATTR,JSON.stringify(touch));write(ATTR,JSON.stringify(touch));
 }
 if(last)return last;
 if(first)return first;
 const initial={landing_url:location.href,entry_referrer:document.referrer||"",captured_at:new Date().toISOString(),params:{}};
 write(FIRST_ATTR,JSON.stringify(initial));write(ATTR,JSON.stringify(initial));return initial;
}
function send(event,segment){
 if(!accepted())return;
 const attribution=captureAttribution();
 const sourceUrl=attribution&&attribution.landing_url?attribution.landing_url:location.href;
 fetch("https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-auto-tracker-event",{
  method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({visitor_key:getKey(),event_key:event,segment_key:segment||segForPath(),consent:true,source_url:sourceUrl,path:location.pathname,referrer:(attribution&&attribution.entry_referrer)||document.referrer||null}),
  keepalive:true
 }).catch(()=>{});
}
function start(){
 if(!accepted())return;
 send(eventForPath(),segForPath());
 try{const seen=read(SEEN);if(seen)send("repeat_visit",segForPath());write(SEEN,String(Date.now()))}catch(_){}
}
document.addEventListener("valmex:consent-accepted",start);
document.addEventListener("click",e=>{
 if(!accepted())return;
 const t=e.target.closest("a,button");if(!t)return;
 const href=t.getAttribute("href")||"",label=(t.innerText+" "+href+" "+t.id+" "+t.className).toLowerCase();
 const targetPath=(()=>{try{return new URL(href,location.href).pathname}catch(_){return href}})();
 const targetSeg=segForPath(targetPath);
 let ev=null,seg=targetSeg==="general"?segForPath():targetSeg;
 if(/rate|finant|microinvest|credit/.test(label)){ev="finance_view";if(/fatad/.test(label))seg="fatada_rate";else if(/acoper/.test(label))seg="acoperis_rate"}
 else if(/calculator|calculeaza|calculează|estimare/.test(label)||/calculator/.test(targetPath)){ev="calculator_use"}
 else if(/proiect/.test(label)){ev="project_view"}
 else if(/acoperis|fatade|amk/.test(targetPath)){ev="category_view"}
 else if(/formular|oferta|solicit|contact/.test(label)){ev="form_open"}
 else if(/chat/.test(label)){ev="chat_start"}
 if(ev)send(ev,seg);
});
document.addEventListener("submit",e=>{
 if(!accepted())return;
 const f=e.target;if(!(f instanceof HTMLFormElement))return;
 send("lead_submit",segForPath());
},true);
start();
})();