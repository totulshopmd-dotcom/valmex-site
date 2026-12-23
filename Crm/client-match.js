(function(){
'use strict';
function cleanName(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('ro').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')}
function cleanPhone(value){let v=String(value||'').replace(/\D/g,'');if(v.startsWith('00'))v=v.slice(2);if(v.startsWith('0'))v='373'+v.slice(1);if(v.length===8)v='373'+v;return v}
function cleanEmail(value){return String(value||'').trim().toLocaleLowerCase('ro')}
function styleDialog(){
 if(document.getElementById('vmx-client-match-style'))return;
 const style=document.createElement('style');style.id='vmx-client-match-style';
 style.textContent='.vmx-client-match-overlay{position:fixed;inset:0;z-index:2147483646;background:rgba(15,23,42,.62);display:flex;align-items:center;justify-content:center;padding:16px}.vmx-client-match{box-sizing:border-box;width:min(520px,100%);max-height:90dvh;overflow:auto;background:#fff;border:1px solid #e7eaf0;border-radius:18px;padding:22px;box-shadow:0 24px 70px #0f172a40;color:#202631;font:14px Arial,sans-serif}.vmx-client-match h2{font-size:20px;line-height:1.25;margin:0 0 7px}.vmx-client-match p{font-size:13px;line-height:1.5;color:#667085;margin:0 0 14px}.vmx-client-match-list{display:grid;gap:9px;margin:13px 0}.vmx-client-match-card{border:1px solid #e2e6ec;border-radius:12px;padding:12px;display:grid;gap:7px}.vmx-client-match-card strong{font-size:14px}.vmx-client-match-meta{font-size:12px;line-height:1.45;color:#667085}.vmx-client-match-reason{font-size:11px;font-weight:700;color:#9a3412}.vmx-client-match-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}.vmx-client-match button{border:1px solid #d8dde5;border-radius:9px;padding:10px 13px;background:#fff;color:#273142;font-weight:700;cursor:pointer}.vmx-client-match button.primary{background:#e30613;border-color:#e30613;color:#fff}.vmx-client-match button.use{border-color:#c9e3d1;background:#f4fbf6;color:#176b37}.vmx-client-match button:focus-visible{outline:3px solid #e3061333;outline-offset:2px}';
 document.head.appendChild(style);
}
function resolve(db,details,options){
 options=options||{};
 return new Promise(async function(resolvePromise){
  try{
   const {data,error}=await db.from('clients').select('id,client_code,first_name,last_name,phone,email,locality,deleted_at').is('deleted_at',null).order('created_at',{ascending:false}).limit(1000);
   if(error)throw new Error('Verificarea clienților existenți a eșuat: '+error.message);
   const name=cleanName([details.first_name,details.last_name].filter(Boolean).join(' '));
   const phone=cleanPhone(details.phone),email=cleanEmail(details.email);
   const excluded=new Set(options.excludeIds||[]);
   const candidates=(data||[]).filter(c=>!excluded.has(c.id)).map(c=>{
    const n=cleanName([c.first_name,c.last_name].filter(Boolean).join(' '));
    const p=cleanPhone(c.phone),e=cleanEmail(c.email);
    const sameName=!!name&&n===name,samePhone=!!phone&&p.length>=8&&phone.length>=8&&p.slice(-8)===phone.slice(-8);
    const sameEmail=!!email&&e===email;
    if(!sameName&&!samePhone&&!sameEmail)return null;
    const reasons=[];if(sameName)reasons.push('Nume și prenume identice');if(samePhone)reasons.push('Telefon identic');if(sameEmail)reasons.push('Email identic');
    return {client:c,reasons,rank:(samePhone?4:0)+(sameEmail?3:0)+(sameName?2:0)};
   }).filter(Boolean).sort((a,b)=>b.rank-a.rank);
   if(!candidates.length){resolvePromise({action:'new',matched:false});return;}
   styleDialog();
   const overlay=document.createElement('div');overlay.className='vmx-client-match-overlay';
   const panel=document.createElement('section');panel.className='vmx-client-match';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
   const title=document.createElement('h2');title.textContent='Am găsit un client posibil existent';
   const intro=document.createElement('p');intro.textContent='Verifică datele înainte de a crea o fișă nouă. Același nume poate aparține unor persoane diferite.';
   const list=document.createElement('div');list.className='vmx-client-match-list';
   candidates.slice(0,8).forEach(({client,reasons})=>{
    const card=document.createElement('div');card.className='vmx-client-match-card';
    const nameEl=document.createElement('strong');nameEl.textContent=[client.first_name,client.last_name].filter(Boolean).join(' ')+' · '+(client.client_code||'Fără cod');
    const meta=document.createElement('div');meta.className='vmx-client-match-meta';meta.textContent='Telefon: '+(client.phone||'—')+' · Localitate: '+(client.locality||'—')+' · Email: '+(client.email||'—');
    const reason=document.createElement('div');reason.className='vmx-client-match-reason';reason.textContent=reasons.join(' · ');
    const use=document.createElement('button');use.type='button';use.className='use';use.textContent='Este același client';
    use.addEventListener('click',()=>finish({action:'existing',client,matched:true,reasons}));
    card.append(nameEl,meta,reason,use);list.appendChild(card);
   });
   const actions=document.createElement('div');actions.className='vmx-client-match-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Anulează';
   cancel.addEventListener('click',()=>finish({action:'cancel',matched:true}));
   const create=document.createElement('button');create.type='button';create.className='primary';create.textContent='Creează client nou';
   create.addEventListener('click',()=>finish({action:'new',matched:true,forceNew:true}));
   actions.append(cancel,create);panel.append(title,intro,list,actions);overlay.appendChild(panel);
   function finish(result){overlay.remove();resolvePromise(result)}
   overlay.addEventListener('click',e=>{if(e.target===overlay)finish({action:'cancel',matched:true})});
   const onKey=e=>{if(e.key==='Escape'&&overlay.isConnected){document.removeEventListener('keydown',onKey);finish({action:'cancel',matched:true})}};
   document.addEventListener('keydown',onKey);
   document.body.appendChild(overlay);
  }catch(error){resolvePromise({action:'error',error});}
 });
}
async function suggest(db,field,query){
  const q=cleanName(query);if(!db||q.length<1)return [];
  const column=field==='last_name'?'last_name':'first_name';
  const {data,error}=await db.from('clients').select('first_name,last_name').is('deleted_at',null).order('created_at',{ascending:false}).limit(1000);
  if(error)throw error;
  const seen=new Set(),values=[];
  (data||[]).forEach(client=>{const value=String(client[column]||'').trim(),key=cleanName(value);if(value&&key.includes(q)&&!seen.has(key)){seen.add(key);values.push(value);}});
  return values.sort((a,b)=>a.localeCompare(b,'ro')).slice(0,12);
 }
 window.VALMEX_CLIENT_MATCH={resolve,suggest,normalizeName:cleanName,normalizePhone:cleanPhone};
})();