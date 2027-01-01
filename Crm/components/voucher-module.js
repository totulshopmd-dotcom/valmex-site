(function(w,d){
 'use strict';
 const api={};
 const $=id=>d.getElementById(id);
 const clean=v=>String(v??'').trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fullName=c=>[c?.first_name,c?.last_name].filter(Boolean).join(' ').trim();
 const date=v=>v?new Date(v).toLocaleDateString('ro-RO'):'—';
 let state={ctx:null,rows:[],vouchers:[],transfers:[],editing:null,busy:false};
 function feedback(message){const el=$('vxFeedback');if(!el)return;el.textContent=message;el.style.display=message?'block':'none';}
 function modal(id,open){$(id)?.classList.toggle('open',!!open);}
 function setBusy(value){state.busy=value;const b=$('vxSaveEdit');if(b){b.disabled=value;b.textContent=value?'Se salvează…':'Salvează';}}
 async function load(){
  feedback('');
  $('vxConnectionState').textContent='SE ÎNCARCĂ DATELE';
  $('vxRows').innerHTML='<tr><td colspan="5"><div class="vx-empty">Se încarcă registrul…</div></td></tr>';
  const db=w.VALMEX_DB;
  const {data:warranties,error:we}=await db.from('warranties')
   .select('id,warranty_code,client_id,project_id,status,issued_at,work_category')
   .not('issued_at','is',null).neq('status','anulata').order('issued_at',{ascending:false}).limit(1000);
  if(we)throw we;
  const warrantyRows=warranties||[];
  const projectIds=[...new Set(warrantyRows.map(x=>x.project_id).filter(Boolean))];
  const clientIds=[...new Set(warrantyRows.map(x=>x.client_id).filter(Boolean))];
  const [pr,cl]=await Promise.all([
   projectIds.length?db.from('projects').select('id,project_code,title,status,deleted_at,client_id').in('id',projectIds):Promise.resolve({data:[],error:null}),
   clientIds.length?db.from('clients').select('id,client_code,first_name,last_name,phone,deleted_at').in('id',clientIds):Promise.resolve({data:[],error:null})
  ]);
  if(pr.error)throw pr.error;if(cl.error)throw cl.error;
  const projects=new Map((pr.data||[]).map(x=>[x.id,x]));
  const clients=new Map((cl.data||[]).map(x=>[x.id,x]));
  const eligibleWarranties=warrantyRows.filter(x=>{
   const p=projects.get(x.project_id),c=clients.get(x.client_id);
   return p&&!p.deleted_at&&c&&!c.deleted_at&&p.client_id===x.client_id;
  }).sort((a,b)=>new Date(b.issued_at||0).getTime()-new Date(a.issued_at||0).getTime());
  // One Voucher belongs to one project. If a project has several certificates,
  // show it once and use the newest issued certificate as the register reference.
  const projectWarrantyMap=new Map();
  eligibleWarranties.forEach(x=>{if(!projectWarrantyMap.has(x.project_id))projectWarrantyMap.set(x.project_id,x);});
  const eligible=[...projectWarrantyMap.values()];
  const projectIdsEligible=eligible.map(x=>x.project_id);
  const [vr,tr]=await Promise.all([
   projectIdsEligible.length?db.from('valmex_vouchers').select('id,project_id,warranty_id,voucher_code,original_client_id,recipient_first_name,recipient_last_name,recipient_phone,value_eur,value_source,redeemed_at,redemption_reference,assigned_at,updated_at').in('project_id',projectIdsEligible):Promise.resolve({data:[],error:null}),
   db.from('valmex_voucher_transfers').select('id,voucher_id,change_type,created_at').order('created_at',{ascending:false}).limit(2000)
  ]);
  if(vr.error)throw vr.error;if(tr.error)throw tr.error;
  state.vouchers=vr.data||[];state.transfers=tr.data||[];
  const voucherMap=new Map(state.vouchers.map(x=>[x.project_id,x]));
  state.rows=eligible.map(x=>({warranty:x,project:projects.get(x.project_id),client:clients.get(x.client_id),voucher:voucherMap.get(x.project_id)||null}));
  $('vxEligibleCount').textContent=String(state.rows.length);
  $('vxAssignedCount').textContent=String(state.vouchers.length);
  $('vxPendingCount').textContent=String(Math.max(0,state.rows.length-state.vouchers.length));
  $('vxTransferCount').textContent=String(state.transfers.filter(x=>x.change_type==='transfer').length);
  $('vxConnectionState').textContent='DATE CONECTATE';
  render();
 }
 function render(){
  const q=clean($('vxSearch').value).toLocaleLowerCase('ro');
  const filter=$('vxFilter').value;
  const rows=state.rows.filter(x=>{
   const assigned=!!x.voucher;
   if(filter==='pending'&&assigned)return false;
   if(filter==='assigned'&&!assigned)return false;
   const hay=[fullName(x.client),x.client.phone,x.client.client_code,x.warranty.warranty_code,x.project.project_code,x.project.title,x.voucher?.voucher_code,x.voucher?.recipient_first_name,x.voucher?.recipient_last_name,x.voucher?.recipient_phone].join(' ').toLocaleLowerCase('ro');
   return !q||hay.includes(q);
  });
  if(!rows.length){$('vxRows').innerHTML='<tr><td colspan="5"><div class="vx-empty"><strong>Nu există înregistrări pentru filtrul ales</strong>Certificatele eligibile apar automat în acest registru după emiterea garanției.</div></td></tr>';return;}
  $('vxRows').innerHTML=rows.map(x=>{
   const v=x.voucher,c=x.client,p=x.project;
   const beneficiary=v?esc(v.recipient_first_name+' '+v.recipient_last_name)+'<small>'+esc(v.recipient_phone)+'</small>':'<span style="color:#98a1ad">Neatribuit</span>';
   const status=v?(v.redeemed_at?'<span class="vx-status used">Utilizat</span>':'<span class="vx-status assigned">Atribuit</span>'):'<span class="vx-status">Neatribuit</span>';
   const actions=v
    ?'<button class="vx-btn" data-action="edit" data-id="'+esc(v.id)+'">Editează</button> <button class="vx-btn" data-action="transfer" data-id="'+esc(v.id)+'">Transferă</button> '+(v.redeemed_at?'':'<button class="vx-btn primary" data-action="redeem" data-id="'+esc(v.id)+'">Marchează utilizat</button> ')+'<button class="vx-btn" data-action="history" data-id="'+esc(v.id)+'">Istoric</button>'
    :'<button class="vx-btn primary" data-action="assign" data-id="'+esc(x.warranty.id)+'">Atribuie voucher</button>';
   return '<tr><td><strong>'+esc(fullName(c)||'Client')+'</strong><small>'+esc(c.client_code||'')+' · '+esc(x.warranty.warranty_code)+'</small></td><td><strong>'+esc(p.title||'Proiect')+'</strong><small>'+esc(p.project_code||'')+' · Certificat emis</small></td><td>'+beneficiary+(v?'<small>Cod: '+esc(v.voucher_code)+'</small>':'')+'</td><td>'+status+(v?'<small>Valoare: '+esc(Number(v.value_eur).toLocaleString(\'ro-RO\'))+' EUR</small>':'')+'<small>Certificat emis: '+date(x.warranty.issued_at)+'</small></td><td>'+actions+'</td></tr>';
  }).join('');
 }
 function openEditor(mode,rowOrVoucher){
  const isAssigned=mode==='transfer'||mode==='edit';
  const voucher=isAssigned?rowOrVoucher:null;
  const row=isAssigned?state.rows.find(x=>x.voucher?.id===voucher.id):state.rows.find(x=>x.warranty.id===rowOrVoucher);
  if(!row)return;
  state.editing={mode,row,voucher};
  $('vxEditTitle').textContent=mode==='transfer'?'Transfer beneficiar':mode==='edit'?'Editează beneficiarul':'Atribuire voucher';
  $('vxEditContext').textContent=row.client.client_code+' · '+row.project.project_code+' · Certificat '+row.warranty.warranty_code;
  $('vxFirstName').value=voucher?voucher.recipient_first_name:row.client.first_name||'';
  $('vxLastName').value=voucher?voucher.recipient_last_name:row.client.last_name||'';
  $('vxPhone').value=voucher?voucher.recipient_phone:row.client.phone||'';
  $('vxValueWrap').style.display=mode==='assign'?'block':'none';
  $('vxValue').value=voucher?String(voucher.value_eur||100):'100';
  $('vxValueCustom').value='';
  $('vxSaveEdit').textContent=mode==='transfer'?'Confirmă transferul':mode==='edit'?'Salvează modificările':'Atribuie voucher';
  modal('vxEditModal',true);
  $('vxFirstName').focus();
 }
 async function save(e){
  e.preventDefault();if(state.busy||!state.editing)return;
  const first=clean($('vxFirstName').value),last=clean($('vxLastName').value),phone=clean($('vxPhone').value);
  const value=Number($('vxValueCustom').value||$('vxValue').value);
  if(!first||!last||!phone){feedback('Completează prenumele, numele și telefonul beneficiarului.');return;}
  if(state.editing.mode==='assign'&&(!Number.isFinite(value)||value<100||value>800)){feedback('Valoarea voucherului trebuie să fie între 100 și 800 EUR.');return;}
  setBusy(true);feedback('');
  try{
   const {mode,row,voucher}=state.editing;
   const rpc=mode==='assign'?'valmex_assign_voucher':'valmex_transfer_voucher';
   const args=mode==='transfer'
    ?{p_voucher_id:voucher.id,p_first_name:first,p_last_name:last,p_phone:phone,p_change_type:mode}
    :{p_warranty_id:row.warranty.id,p_first_name:first,p_last_name:last,p_phone:phone,p_value_eur:value,p_value_source:$('vxValueCustom').value?'manual':'preset'};
   const {error}=await w.VALMEX_DB.rpc(rpc,args);
   if(error)throw error;
   modal('vxEditModal',false);state.editing=null;
   await load();
   feedback(mode==='transfer'?'Beneficiarul a fost transferat. Istoricul transferului a fost păstrat.':mode==='edit'?'Datele beneficiarului au fost actualizate. Modificarea a fost păstrată în istoric.':'Voucherul a fost atribuit beneficiarului.');
  }catch(err){feedback(err?.message||'Operațiunea nu a putut fi salvată.');}
  finally{setBusy(false);}
 }
 async function showHistory(voucherId){
  const voucher=state.vouchers.find(x=>x.id===voucherId);if(!voucher)return;
  $('vxHistoryContext').textContent=voucher.voucher_code+' · '+voucher.recipient_first_name+' '+voucher.recipient_last_name;
  $('vxHistoryRows').innerHTML='<div class="vx-empty">Se încarcă istoricul…</div>';
  modal('vxHistoryModal',true);
  const {data,error}=await w.VALMEX_DB.from('valmex_voucher_transfers')
   .select('id,change_type,previous_first_name,previous_last_name,previous_phone,new_first_name,new_last_name,new_phone,created_at')
   .eq('voucher_id',voucherId).order('created_at',{ascending:false}).limit(100);
  if(error){$('vxHistoryRows').innerHTML='<div class="vx-empty">Istoricul nu a putut fi încărcat.</div>';return;}
  const rows=data||[];
  $('vxHistoryRows').innerHTML=rows.length?rows.map(x=>'<article class="vx-history-item"><strong>'+esc(x.change_type==='edit'?'Modificare date beneficiar':'Transfer beneficiar')+'</strong><br><strong>'+esc(x.previous_first_name+' '+x.previous_last_name)+'</strong> ('+esc(x.previous_phone)+')<br>↓<br><strong>'+esc(x.new_first_name+' '+x.new_last_name)+'</strong> ('+esc(x.new_phone)+')<small> · '+date(x.created_at)+'</small></article>').join(''):'<div class="vx-empty">Nu au fost efectuate transferuri pentru acest voucher.</div>';
 }
 async function redeemVoucher(id){
  const v=state.vouchers.find(x=>x.id===id);if(!v||v.redeemed_at)return;
  const reference=clean(window.prompt('Introdu referința ofertei sau contractului pentru care se utilizează voucherul:'));
  if(!reference)return;
  if(!window.confirm('Confirmi utilizarea integrală a voucherului '+v.voucher_code+' în valoare de '+v.value_eur+' EUR? Această operațiune nu poate fi anulată.'))return;
  try{const {error}=await w.VALMEX_DB.rpc('valmex_redeem_voucher',{p_voucher_id:id,p_reference:reference});if(error)throw error;await load();feedback('Voucherul a fost marcat ca utilizat.');}catch(e){feedback(e?.message||'Voucherul nu a putut fi marcat ca utilizat.');}
 }
 function bind(){
  $('vxRefresh').addEventListener('click',()=>load().catch(e=>feedback(e.message||'Eroare la încărcare.')));
  $('vxSearch').addEventListener('input',render);$('vxFilter').addEventListener('change',render);
  $('vxRows').addEventListener('click',e=>{
   const b=e.target.closest('button[data-action]');if(!b)return;
   const action=b.dataset.action,id=b.dataset.id;
   if(action==='assign')openEditor('assign',id);
   if(action==='transfer'){const v=state.vouchers.find(x=>x.id===id);if(v)openEditor('transfer',v);}
   if(action==='edit'){const v=state.vouchers.find(x=>x.id===id);if(v)openEditor('edit',v);}
   if(action==='history')showHistory(id);
   if(action==='redeem')redeemVoucher(id);
  });
  $('vxEditForm').addEventListener('submit',save);
  $('vxCancelEdit').addEventListener('click',()=>modal('vxEditModal',false));
  $('vxCloseHistory').addEventListener('click',()=>modal('vxHistoryModal',false));
  ['vxEditModal','vxHistoryModal'].forEach(id=>$(id).addEventListener('click',e=>{if(e.target.id===id)modal(id,false)}));
 }
 api.mount=async function(ctx){
  state.ctx=ctx;bind();
  try{await load();}catch(e){$('vxConnectionState').textContent='EROARE DATE';$('vxRows').innerHTML='<tr><td colspan="5"><div class="vx-empty"><strong>Registrul nu a putut fi încărcat</strong>'+esc(e?.message||'Verifică accesul și conexiunea.')+'</div></td></tr>';feedback(e?.message||'Eroare la încărcare.');}
 };
 w.VALMEX_VOUCHER_MODULE=Object.freeze(api);
})(window,document);
