(function(w,d){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v?new Date(v).toLocaleString('ro-RO',{dateStyle:'short',timeStyle:'short'}):'—';
const labelOp=v=>({INSERT:'Adăugare',UPDATE:'Modificare',DELETE:'Ștergere',EXPORT:'Export'}[v]||v||'—');
const titleTable=v=>({clients:'Clienți',projects:'Proiecte',quotations:'Oferte',quotation_items:'Poziții ofertă',chat_messages:'Mesaje chat',chat_conversations:'Conversații chat',chat_attachments:'Atașamente chat',documents:'Documente',contracts:'Contracte',payments:'Plăți',tasks:'Sarcini',work_sessions:'Pontaj',warranties:'Garanții',interventions:'Intervenții',project_materials:'Materiale proiect'}[v]||v||'—');
function mount(ctx){
 const host=d.querySelector('.vm-content'); if(!host)return;
 host.innerHTML=`
 <style>
 .audit-wrap{display:grid;gap:14px}.audit-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.audit-stat,.audit-panel{background:#fff;border:1px solid #e8e8e8;border-radius:12px;padding:15px}.audit-stat small{display:block;color:#777;font-size:11px}.audit-stat strong{display:block;font-size:23px;margin-top:5px}.audit-filters{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr auto;gap:8px}.audit-filters input,.audit-filters select{width:100%;min-width:0;padding:10px;border:1px solid #ddd;border-radius:8px;background:#fff;font:12px Arial}.audit-btn{border:0;border-radius:8px;padding:10px 13px;background:#202020;color:#fff;font-size:12px;font-weight:700}.audit-btn.light{background:#fff;color:#222;border:1px solid #ddd}.audit-table-wrap{overflow:auto}.audit-table{width:100%;border-collapse:collapse;min-width:720px}.audit-table th,.audit-table td{padding:11px 9px;border-bottom:1px solid #eee;text-align:left;font-size:12px;vertical-align:top}.audit-table th{color:#777;font-size:10px;text-transform:uppercase;letter-spacing:.5px}.audit-table tr[data-id]{cursor:pointer}.audit-table tr[data-id]:hover{background:#fafafa}.audit-op{display:inline-block;padding:4px 7px;border-radius:20px;background:#f1f1f1;font-size:10px;font-weight:700}.audit-op.DELETE{background:#fff0f0;color:#b4232c}.audit-op.UPDATE{background:#fff6e5;color:#8a5b00}.audit-op.INSERT{background:#eaf7ef;color:#176b39}.audit-muted{color:#888}.audit-bottom{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px}.audit-detail{display:none;position:fixed;inset:0;background:#0006;z-index:10020;align-items:center;justify-content:center;padding:16px}.audit-detail.open{display:flex}.audit-detail-card{background:#fff;width:min(850px,100%);max-height:90vh;overflow:auto;border-radius:13px;padding:18px}.audit-json{background:#f6f7f8;padding:12px;border-radius:8px;overflow:auto;font:11px/1.5 monospace;white-space:pre-wrap;word-break:break-word}.audit-head{display:flex;justify-content:space-between;align-items:center;gap:10px}.audit-empty{text-align:center;padding:30px;color:#777;font-size:13px}
 @media(max-width:760px){.audit-stats{grid-template-columns:1fr 1fr}.audit-filters{grid-template-columns:1fr 1fr}.audit-filters input:first-child{grid-column:1/-1}.audit-filters button{grid-column:1/-1}.audit-stat:last-child{grid-column:1/-1}}
 </style>
 <div class="vm-head"><div><div class="vm-eyebrow">ADMINISTRARE · CONTROL INTERN</div><h1>Jurnal de audit</h1><p class="vm-sub">Istoric cronologic al operațiunilor înregistrate automat în baza de date.</p></div><div class="vm-actions"><button class="audit-btn light" id="auditRefresh">Reîmprospătează</button><button class="audit-btn" id="auditExport">Export CSV</button></div></div>
 <div class="audit-wrap">
  <div class="audit-stats"><div class="audit-stat"><small>Înregistrări găsite</small><strong id="auditTotal">—</strong></div><div class="audit-stat"><small>Modificări pe pagina curentă</small><strong id="auditUpdates">—</strong></div><div class="audit-stat"><small>Ștergeri pe pagina curentă</small><strong id="auditDeletes">—</strong></div></div>
  <section class="audit-panel">
   <div class="audit-filters">
    <input id="auditSearch" placeholder="Caută în tabel sau ID înregistrare">
    <select id="auditTable"><option value="">Toate modulele</option></select>
    <select id="auditOp"><option value="">Toate acțiunile</option><option value="INSERT">Adăugări</option><option value="UPDATE">Modificări</option><option value="DELETE">Ștergeri</option><option value="EXPORT">Exporturi</option></select>
    <input id="auditFrom" type="date" aria-label="De la">
    <input id="auditTo" type="date" aria-label="Până la">
   </div>
   <div class="audit-bottom"><span class="audit-muted" id="auditStatus">Se încarcă jurnalul…</span><button class="audit-btn light" id="auditApply">Aplică filtrele</button></div>
  </section>
  <section class="audit-panel"><div class="audit-table-wrap"><table class="audit-table"><thead><tr><th>Data și ora</th><th>Utilizator</th><th>Modul</th><th>Acțiune</th><th>ID înregistrare</th></tr></thead><tbody id="auditRows"><tr><td colspan="5" class="audit-empty">Se încarcă…</td></tr></tbody></table></div><div class="audit-bottom"><span class="audit-muted" id="auditPageInfo"></span><div class="vm-actions"><button class="audit-btn light" id="auditPrev">Anterior</button><button class="audit-btn light" id="auditNext">Următor</button></div></div></section>
 </div>
 <div class="audit-detail" id="auditDetail"><div class="audit-detail-card"><div class="audit-head"><h2 style="font-size:16px;margin:0">Detalii operațiune</h2><button class="audit-btn light" id="auditClose">Închide</button></div><div id="auditDetailBody" style="margin-top:14px"></div></div></div>`;
 const db=w.VALMEX_DB, pageSize=50;let page=0,rows=[],total=0,actorNames={};
 const $=id=>d.getElementById(id);
 const tables=['clients','projects','quotations','quotation_items','chat_messages','chat_conversations','chat_attachments','documents','contracts','payments','tasks','work_sessions','warranties','interventions','project_materials','client_reminders','work_session_pauses','work_session_corrections'];
 $('auditTable').insertAdjacentHTML('beforeend',tables.map(t=>'<option value="'+t+'">'+esc(titleTable(t))+'</option>').join(''));
 function filters(){return {table:$('auditTable').value,op:$('auditOp').value,search:$('auditSearch').value.trim(),from:$('auditFrom').value,to:$('auditTo').value}}
 async function load(){
  $('auditStatus').textContent='Se încarcă…';$('auditRows').innerHTML='<tr><td colspan="5" class="audit-empty">Se încarcă…</td></tr>';
  let q=db.from('crm_audit_log').select('id,table_name,operation,record_id,actor_id,changed_at,old_data,new_data',{count:'exact'}).order('changed_at',{ascending:false}).range(page*pageSize,(page+1)*pageSize-1);
  const f=filters();if(f.table)q=q.eq('table_name',f.table);if(f.op)q=q.eq('operation',f.op);
  if(f.from)q=q.gte('changed_at',new Date(f.from+'T00:00:00').toISOString());
  if(f.to)q=q.lt('changed_at',new Date(new Date(f.to+'T00:00:00').getTime()+86400000).toISOString());
  if(f.search)q=q.or('table_name.ilike.%'+f.search+'%,record_id.ilike.%'+f.search+'%');
  const {data,error,count}=await q;
  if(error){$('auditStatus').textContent='Nu s-a putut citi jurnalul: '+error.message;$('auditRows').innerHTML='<tr><td colspan="5" class="audit-empty">Acces refuzat sau eroare la citire. Verifică permisiunea audit.view și rolul de administrator.</td></tr>';return}
  rows=data||[];total=count||0;
  const ids=[...new Set(rows.map(x=>x.actor_id).filter(Boolean))];
  actorNames={};
  if(ids.length){const {data:profiles}=await db.from('profiles').select('id,full_name,role').in('id',ids);(profiles||[]).forEach(p=>actorNames[p.id]=p.full_name||p.role||p.id)}
  $('auditTotal').textContent=total.toLocaleString('ro-RO');$('auditUpdates').textContent=rows.filter(x=>x.operation==='UPDATE').length;$('auditDeletes').textContent=rows.filter(x=>x.operation==='DELETE').length;
  $('auditStatus').textContent='Afișate '+rows.length+' înregistrări pe această pagină';
  $('auditPageInfo').textContent='Pagina '+(page+1)+' · '+total.toLocaleString('ro-RO')+' înregistrări';
  $('auditPrev').disabled=page===0;$('auditNext').disabled=(page+1)*pageSize>=total;
  $('auditRows').innerHTML=rows.length?rows.map(x=>'<tr data-id="'+esc(x.id)+'"><td>'+esc(fmt(x.changed_at))+'</td><td>'+esc(x.actor_id?(actorNames[x.actor_id]||x.actor_id):'Neautentificat / automatizare')+'</td><td>'+esc(titleTable(x.table_name))+'</td><td><span class="audit-op '+esc(x.operation)+'">'+esc(labelOp(x.operation))+'</span></td><td><span class="audit-muted">'+esc(String(x.record_id||'').slice(0,18))+'</span></td></tr>').join(''):'<tr><td colspan="5" class="audit-empty">Nu există operațiuni pentru filtrele selectate.</td></tr>';
  $('auditRows').querySelectorAll('tr[data-id]').forEach(tr=>tr.addEventListener('click',()=>showDetail(rows.find(x=>String(x.id)===tr.dataset.id))));
 }
 function showDetail(x){if(!x)return;const old=x.old_data||null,now=x.new_data||null;const changed={};if(old&&now){const keys=[...new Set([...Object.keys(old),...Object.keys(now)])];keys.forEach(k=>{if(JSON.stringify(old[k])!==JSON.stringify(now[k]))changed[k]={anterior:old[k]??null,nou:now[k]??null}})}const hasDiff=Object.keys(changed).length>0;const oldView=old&&!hasDiff?{informatie:'Înregistrarea istorică nu conține diferențe între valorile anterioare și cele noi.'}:old;const newView=old&&now?(hasDiff?changed:{informatie:'Nu au fost detectate câmpuri modificate.'}):now;$('auditDetailBody').innerHTML='<div class="audit-stats" style="margin-bottom:12px"><div class="audit-stat"><small>Data</small><strong style="font-size:14px">'+esc(fmt(x.changed_at))+'</strong></div><div class="audit-stat"><small>Acțiune</small><strong style="font-size:14px">'+esc(labelOp(x.operation))+'</strong></div><div class="audit-stat"><small>Autor</small><strong style="font-size:12px;word-break:break-word">'+esc(x.actor_id?(actorNames[x.actor_id]||x.actor_id):'Neautentificat / automatizare')+'</strong></div></div><p style="font-size:12px;color:#777">Tabel: <b>'+esc(x.table_name)+'</b> · ID: <b>'+esc(x.record_id)+'</b></p><div class="audit-stats" style="grid-template-columns:1fr 1fr"><div><h3 style="font-size:12px">Valori anterioare</h3><pre class="audit-json">'+esc(JSON.stringify(oldView,null,2)||'—')+'</pre></div><div><h3 style="font-size:12px">Valori noi</h3><pre class="audit-json">'+esc(JSON.stringify(newView,null,2)||'—')+'</pre></div></div>';$('auditDetail').classList.add('open')}
 function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"'}
 async function exportCsv(){
  $('auditStatus').textContent='Pregătesc exportul…';const f=filters();let q=db.from('crm_audit_log').select('id,table_name,operation,record_id,actor_id,changed_at,old_data,new_data').order('changed_at',{ascending:false}).limit(5000);
  if(f.table)q=q.eq('table_name',f.table);if(f.op)q=q.eq('operation',f.op);if(f.from)q=q.gte('changed_at',new Date(f.from+'T00:00:00').toISOString());if(f.to)q=q.lt('changed_at',new Date(new Date(f.to+'T00:00:00').getTime()+86400000).toISOString());if(f.search)q=q.or('table_name.ilike.%'+f.search+'%,record_id.ilike.%'+f.search+'%');
  const {data,error}=await q;if(error){$('auditStatus').textContent='Export eșuat: '+error.message;return}
  const head=['ID','Data','Autor ID','Tabel','Operațiune','ID înregistrare','Valori vechi','Valori noi'];const lines=[head,...(data||[]).map(x=>[x.id,x.changed_at,x.actor_id,x.table_name,x.operation,x.record_id,JSON.stringify(x.old_data||{}),JSON.stringify(x.new_data||{})])].map(row=>row.map(csvCell).join(';'));
  const {error:logError}=await db.rpc('log_crm_audit_export',{p_exported_rows:(data||[]).length,p_filters:f});if(logError){$('auditStatus').textContent='Export oprit: nu s-a putut înregistra acțiunea în jurnal ('+logError.message+').';return}
  const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=d.createElement('a');a.href=url;a.download='valmex-jurnal-audit-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);$('auditStatus').textContent='Export generat: '+(data||[]).length+' înregistrări (maximum 5.000).';
 }
 $('auditApply').onclick=()=>{page=0;load()};$('auditRefresh').onclick=load;$('auditExport').onclick=exportCsv;$('auditPrev').onclick=()=>{if(page>0){page--;load()}};$('auditNext').onclick=()=>{if((page+1)*pageSize<total){page++;load()}};$('auditClose').onclick=()=>$('auditDetail').classList.remove('open');$('auditDetail').addEventListener('click',e=>{if(e.target===$('auditDetail'))$('auditDetail').classList.remove('open')});$('auditSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){page=0;load()}});
 load();
}
w.VALMEX_AUDIT_MODULE={mount};
})(window,document);