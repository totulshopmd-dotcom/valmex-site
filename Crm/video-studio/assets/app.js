'use strict';
const $=s=>document.querySelector(s),view=$('#view');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const FORMATS={'9:16':[1080,1920],'4:5':[1080,1350],'16:9':[1920,1080],'1:1':[1080,1080]};
const ICON={dash:'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',proj:'M3 6h6l2 2h10v11H3z',add:'M12 5v14M5 12h14',lib:'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6'};
const MIME={html:'text/html',htm:'text/html',css:'text/css',js:'text/javascript',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',ico:'image/x-icon',mp4:'video/mp4',mp3:'audio/mpeg',wav:'audio/wav'};
const ext=p=>p.split('.').pop().toLowerCase(),typed=(p,b)=>new Blob([b],{type:MIME[ext(p)]||'application/octet-stream'});
// ---- IndexedDB
let db;
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('valmex-studio',1);r.onupgradeneeded=()=>['projects','media'].forEach(n=>r.result.createObjectStore(n,{keyPath:'id'}));r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error)});
const tx=(store,mode,fn)=>new Promise((ok,no)=>{const t=db.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const all=s=>tx(s,'readonly',o=>o.getAll()),put=(s,v)=>tx(s,'readwrite',o=>o.put(v)),del=(s,id)=>tx(s,'readwrite',o=>o.delete(id));
// ---- ZIP (citire: stored/deflate, scriere: stored)
async function unzip(file){const b=new Uint8Array(await file.arrayBuffer()),d=new DataView(b.buffer),out=[];let e=b.length-22;
 while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error('Arhivă ZIP invalidă');
 let p=d.getUint32(e+16,true);for(let i=d.getUint16(e+10,true);i>0;i--){const m=d.getUint16(p+10,true),size=d.getUint32(p+20,true),n=d.getUint16(p+28,true),off=d.getUint32(p+42,true);
  const name=new TextDecoder().decode(b.subarray(p+46,p+46+n));p+=46+n+d.getUint16(p+30,true)+d.getUint16(p+32,true);
  if(name.endsWith('/')||name.startsWith('__MACOSX'))continue;const s=off+30+d.getUint16(off+26,true)+d.getUint16(off+28,true);let data=b.subarray(s,s+size);
  if(m===8)data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();else if(m)throw Error('Compresie ZIP nesuportată: '+name);
  out.push({path:name,blob:typed(name,data)})}return out}
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
async function zip(files){const parts=[],dir=[];let off=0;for(const f of files){const data=new Uint8Array(await f.blob.arrayBuffer()),name=new TextEncoder().encode(f.path);let c=~0;for(const x of data)c=CRC[(c^x)&255]^(c>>>8);c=~c>>>0;
  const head=(len,sig)=>{const h=new DataView(new ArrayBuffer(len));h.setUint32(0,sig,true);return h};const l=head(30,0x04034b50),g=head(46,0x02014b50);
  for(const[h,o]of[[l,4],[g,6]]){h.setUint16(o,20,true);h.setUint16(o+2,0x800,true);h.setUint32(o+10,c,true);h.setUint32(o+14,data.length,true);h.setUint32(o+18,data.length,true);h.setUint16(o+22,name.length,true)}
  g.setUint32(42,off,true);parts.push(l,name,data);dir.push(g,name);off+=30+name.length+data.length}
 const size=dir.reduce((a,x)=>a+x.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
 return new Blob([...parts,...dir,e],{type:'application/zip'})}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
// ---- analiza si construire previzualizare
const join=(base,rel)=>{const out=base.split('/').slice(0,-1);for(const x of decodeURIComponent(rel.split(/[?#]/)[0]).split('/')){if(x==='..')out.pop();else if(x&&x!=='.')out.push(x)}return out.join('/')};
const REF=/(\b(?:src|href|poster)\s*=\s*["']|url\(\s*["']?)([^"')<>\s]+)/gi;
const isLocal=u=>!/^(https?:|data:|blob:|mailto:|tel:|#|\/\/|javascript:)/i.test(u)&&/\.\w{2,5}([?#].*)?$/.test(u);
async function analyze(files,main){const ext_=new Set(),miss=new Set();for(const f of files){if(!/^(html?|css|js)$/.test(ext(f.path)))continue;const s=await f.blob.text();
  for(const u of s.match(/https?:\/\/[^\s"'`)<>\\]+/g)||[])if(!u.includes('www.w3.org'))ext_.add(u);
  if(ext(f.path)!=='js')for(const m of s.matchAll(REF))if(isLocal(m[2])&&!files.some(x=>x.path===join(f.path,m[2])))miss.add(m[2])}return{external:[...ext_],missing:[...miss]}}
const dataURL=b=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(b)});
async function inline(files,path,depth=0){const f=files.find(x=>x.path===path);let s=await f.blob.text();const map={};
 for(const m of s.matchAll(REF)){const u=m[2],t=isLocal(u)&&files.find(x=>x.path===join(path,u));if(!t||map[u])continue;
  map[u]=ext(t.path)==='css'&&depth<3?await dataURL(new Blob([await inline(files,t.path,depth+1)],{type:'text/css'})):await dataURL(t.blob)}
 return s.replace(REF,(a,pre,u)=>map[u]?pre+map[u]:a)}
// ---- import
const pick=files=>{const h=files.filter(f=>/^html?$/.test(ext(f.path))).sort((a,b)=>a.path.split('/').length-b.path.split('/').length);return(h.find(f=>/(^|\/)index\.html?$/i.test(f.path))||h[0])?.path};
async function importFiles(list){let files=[];for(const f of list){if(ext(f.name)==='zip')files.push(...await unzip(f));else files.push({path:f.name,blob:typed(f.name,f)})}
 const meta=files.find(f=>f.path==='project.json');let info={};if(meta){info=JSON.parse(await meta.blob.text());files=files.filter(f=>f!==meta)}
 const main=pick(files);if(!main)throw Error('Nu există niciun fișier HTML în import.');
 const p={id:crypto.randomUUID(),name:info.name||list[0].name.replace(/\.\w+$/,''),format:FORMATS[info.format]?info.format:'9:16',created:Date.now(),status:'Neverificat',files,main,...await analyze(files,main)};
 await put('projects',p);go('preview',p.id)}
// ---- ecrane
let urls=[];const url=b=>{const u=URL.createObjectURL(b);urls.push(u);return u};
const card=p=>{const img=p.files.find(f=>/^(png|jpe?g|webp)$/.test(ext(f.path)));return`<div class="card">${img?`<img class="cover" src="${url(img.blob)}" alt="">`:`<div class="cover">${p.format}</div>`}<div><b>${esc(p.name)}</b><div class="muted">${new Date(p.created).toLocaleDateString('ro')} · ${p.format} · ${p.status}</div>
<div class="bar" data-id="${p.id}"><button class="red" data-a="open">Deschide</button><button data-a="ren">Redenumește</button><button data-a="dup">Duplică</button><button data-a="zip">ZIP</button><button data-a="rm">Șterge</button></div></div></div>`};
const actions=`<div class="bar"><button class="red" data-a="new">PROIECT NOU</button><button data-a="imp">IMPORTĂ PROIECT</button></div>`;
const grid=l=>l.length?`<div class="grid">${l.map(card).join('')}</div>`:'<p class="muted">Niciun proiect. Importați un fișier HTML sau ZIP.</p>';
let folder='';
const SCREENS={
 async dash(){const p=(await all('projects')).sort((a,b)=>b.created-a.created),m=await all('media');
  return`<h2>Dashboard</h2>${actions}<p>${p.length} proiecte salvate · ${m.length} materiale în bibliotecă · formate recente: ${[...new Set(p.map(x=>x.format))].slice(0,3).join(', ')||'niciunul'}</p><h3>Proiecte recente</h3>${grid(p.slice(0,6))}`},
 async proj(){return`<h2>Proiecte</h2>${actions}${grid((await all('projects')).sort((a,b)=>b.created-a.created))}`},
 async add(){return`<h2>Proiect nou</h2><div class="bar"><input id="pn" placeholder="Numele proiectului" aria-label="Numele proiectului"><select id="pf" aria-label="Format">${Object.entries(FORMATS).map(([k,v])=>`<option value="${k}">${k} – ${v.join(' × ')}</option>`).join('')}</select><button class="red" data-a="create">Creează</button></div>`},
 async lib(){const m=await all('media'),dirs=[...new Set(m.map(x=>x.folder))].filter(Boolean);
  return`<h2>Biblioteca media</h2><div class="bar"><input id="fd" placeholder="Director pentru încărcare" value="${esc(folder)}"><button class="red" data-a="up">Încarcă fișiere</button><select id="ff" aria-label="Filtru director"><option value="">Toate directoarele</option>${dirs.map(d=>`<option ${d===folder?'selected':''}>${esc(d)}</option>`).join('')}</select></div><div class="grid">${m.filter(x=>!folder||x.folder===folder).map(x=>{const u=url(x.blob),t=x.blob.type;return`<div class="card">${t.startsWith('image')?`<img class="cover" src="${u}" alt="">`:t.startsWith('video')?`<video class="cover" src="${u}" controls></video>`:`<div class="cover"><audio src="${u}" controls></audio></div>`}<div><b>${esc(x.name)}</b><div class="muted">${esc(x.folder||'fără director')} · ${(x.blob.size/1048576).toFixed(1)} MB</div><div class="bar" data-id="${x.id}"><button data-a="mdl">Descarcă</button><button data-a="mrm">Șterge</button></div></div></div>`}).join('')}</div>`},
 async preview(id){const p=await tx('projects','readonly',o=>o.get(id));current=p;const list=(t,l)=>l.length?`<h3>${t} (${l.length})</h3><ul>${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
  return`<h2>${esc(p.name)} <small class="muted" id="st">${p.status}</small></h2><div class="bar"><button class="red" data-a="run">Rulează proiectul</button><button data-a="stop">Oprește</button><button data-a="full">Ecran complet</button><select id="res" aria-label="Format previzualizare">${Object.keys(FORMATS).map(k=>`<option ${k===p.format?'selected':''}>${k}</option>`).join('')}</select><button data-a="ok">Marchează verificat</button></div>
  <p class="muted">Rulează izolat, fără acces la datele studioului. Porniți numai proiecte în care aveți încredere. Redarea se comandă din butoanele proiectului.</p><div class="stage" id="stage"></div><p id="err"></p>
  <p class="muted">Fișier principal: ${esc(p.main)} · ${p.files.length} fișiere</p>${list('Resurse locale lipsă',p.missing)}${list('Adrese externe',p.external)}`}
};
let current,screen='dash',arg;
async function go(s,a){screen=s;arg=a;urls.forEach(URL.revokeObjectURL);urls=[];view.innerHTML=await SCREENS[s](a);
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.s===s));
 if(navigator.storage?.estimate){const e=await navigator.storage.estimate();$('#space').textContent=`Spațiu: ${(e.usage/1048576).toFixed(0)} MB din ${(e.quota/1073741824).toFixed(1)} GB`}}
function fit(){const f=$('iframe'),st=$('#stage');if(!f)return;const[w,h]=FORMATS[$('#res').value],full=document.fullscreenElement===st,k=(full?innerHeight:st.clientHeight)/h,s=Math.min(k,st.clientWidth/w);
 // fereastra interioara are minimum 540 px latime, apoi este micsorata
 const iw=Math.max(540,w/2),ih=iw*h/w,z=w*s/iw;f.style.cssText=`width:${iw}px;height:${ih}px;transform:scale(${z});margin:${(ih*z-ih)/2}px ${(iw*z-iw)/2}px`}
async function act(a,id){const get=()=>tx('projects','readonly',o=>o.get(id));
 if(a==='new')return go('add');if(a==='imp')return $('#imp').click();if(a==='up'){folder=$('#fd').value.trim();return $('#med').click()}
 if(a==='open')return go('preview',id);
 if(a==='create'){const name=$('#pn').value.trim();if(!name)throw Error('Introduceți numele proiectului.');const format=$('#pf').value;
  const html=`<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;background:#000;color:#fff;font:40px sans-serif;display:grid;place-items:center;height:100vh"><p>${esc(name)}</p>`;
  const p={id:crypto.randomUUID(),name,format,created:Date.now(),status:'Ciornă',main:'index.html',files:[{path:'index.html',blob:typed('index.html',html)}],external:[],missing:[]};await put('projects',p);return go('preview',p.id)}
 if(a==='ren'){const p=await get(),n=prompt('Nume nou',p.name);if(n?.trim()){p.name=n.trim();await put('projects',p)}}
 if(a==='dup'){const p=await get();await put('projects',{...p,id:crypto.randomUUID(),name:p.name+' (copie)',created:Date.now()})}
 if(a==='zip'){const p=await get();return download(await zip([...p.files,{path:'project.json',blob:new Blob([JSON.stringify({name:p.name,format:p.format})])}]),p.name+'.zip')}
 if(a==='rm'){if(!confirm('Ștergeți definitiv proiectul?'))return;await del('projects',id)}
 if(a==='mrm'){if(!confirm('Ștergeți materialul?'))return;await del('media',id)}
 if(a==='mdl'){const m=await tx('media','readonly',o=>o.get(id));return download(m.blob,m.name)}
 if(a==='run'){const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts allow-downloads');
  const spy="<script>onerror=m=>parent.postMessage({err:String(m)},'*')<\/script>",html=await inline(current.files,current.main);
  f.srcdoc=/<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,m=>m+spy):html.replace(/^(\s*<!doctype[^>]*>)?/i,m=>m+spy);$('#err').textContent='';$('#stage').replaceChildren(f);return fit()}
 if(a==='stop')return $('#stage').replaceChildren();
 if(a==='full')return $('#stage').requestFullscreen();
 if(a==='ok'){if(!$('iframe'))throw Error('Rulați și verificați proiectul înainte de a-l marca.');current.status='Verificat';await put('projects',current);$('#st').textContent=current.status;return}
 await go(screen,arg)}
const fail=e=>alert(e.message||e);
$('#nav').innerHTML=[['dash','Dashboard'],['proj','Proiecte'],['add','Proiect nou'],['lib','Biblioteca media']].map(([s,n])=>`<button data-s="${s}" title="${n}"><svg viewBox="0 0 24 24"><path d="${ICON[s]}"/></svg><span>${n}</span></button>`).join('');
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.s)go(b.dataset.s).catch(fail);else if(b.dataset.a)act(b.dataset.a,b.parentElement.dataset.id).catch(fail)});
view.addEventListener('change',e=>{if(e.target.id==='ff'){folder=e.target.value;go('lib')}if(e.target.id==='res')fit()});
addEventListener('resize',fit);document.addEventListener('fullscreenchange',fit);
addEventListener('message',e=>{if(e.data?.err&&e.source===$('iframe')?.contentWindow){$('#err').textContent='Eroare în proiect: '+e.data.err;current.status='Cu erori';put('projects',current);$('#st').textContent=current.status}});
$('#imp').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length)importFiles(l).catch(fail)};
$('#med').onchange=async e=>{try{for(const f of e.target.files)await put('media',{id:crypto.randomUUID(),name:f.name,folder,blob:typed(f.name,f)});await go('lib')}catch(x){fail(x)}e.target.value=''};
open().then(()=>go('dash')).catch(fail);
