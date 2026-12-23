(function(){
'use strict';
const SOURCE='https://raw.githubusercontent.com/ihangan/laravel-moldova-cuatm/main/database/data/cuatm.json';
function normalize(s){return String(s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLocaleLowerCase('ro').replace(/[^a-z0-9]+/g,' ').trim();}
fetch(SOURCE,{cache:'force-cache'}).then(r=>{if(!r.ok)throw new Error('Locality source unavailable');return r.json();}).then(rows=>{
 const bySlug=new Map(rows.map(x=>[x.slug,x]));
 const list=rows.filter(x=>['town','village','municipality','city'].includes(String(x.type||'').toLowerCase())).map(x=>{
  let p=bySlug.get(x.parent_slug),region='';
  while(p){if(['district','municipality','autonomous_unit','territorial_unit'].includes(String(p.type||'').toLowerCase())){region=p.name_ro||'';break;}p=bySlug.get(p.parent_slug);}
  return {name:x.name_ro||'',region,code:x.statistic_code||x.cuatm_code||''};
 }).filter(x=>x.name).sort((a,b)=>a.name.localeCompare(b.name,'ro'));
 window.VALMEX_LOCALITIES=list;
 window.VALMEX_LOCALITY_SEARCH=function(q){const n=normalize(q);return n?list.filter(x=>normalize(x.name).includes(n)||normalize(x.region).includes(n)).slice(0,12):[];};
 window.dispatchEvent(new Event('valmex-localities-ready'));
 }).catch(err=>console.warn('VALMEX localities:',err));
})();