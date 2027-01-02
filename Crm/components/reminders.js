/* VALMEX CRM – shared contextual reminders. Load after the page Supabase client. */
(function(w,d){
 'use strict';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const templates={
  client:[
   ['client_followup','Revenire la client privind solicitarea.'],
   ['client_decision','Verifică dacă clientul a luat o decizie.'],
   ['client_measurement','Confirmă data măsurătorilor la obiect.'],
   ['client_call','Sună clientul pentru clarificarea detaliilor.'],
   ['client_visit','Stabilește o vizită la obiect.']
  ],
  offer:[
   ['offer_followup','Revino la client privind oferta transmisă.'],
   ['offer_decision','Verifică dacă clientul a analizat oferta.'],
   ['offer_clarify','Contactează clientul pentru clarificarea ofertei.'],
   ['offer_negotiation','Revino pentru discuția condițiilor și prețului.'],
   ['offer_validity','Verifică valabilitatea și interesul pentru ofertă.']
  ],
  project:[
   ['project_materials','Verifică disponibilitatea materialelor pentru proiect.'],
   ['project_site','Programează verificarea la obiect.'],
   ['project_client','Informează clientul despre progresul lucrării.'],
   ['project_deadline','Verifică termenul și etapele proiectului.'],
   ['project_coordination','Coordonează activitățile proiectului.']
  ],
  form:[
   ['form_contact','Contactează solicitantul privind formularul primit.'],
   ['form_details','Clarifică detaliile solicitării.'],
   ['form_offer','Pregătește și transmite oferta solicitată.'],
   ['form_convert','Verifică transformarea solicitării în client/oferă.']
  ],
  employee:[
   ['employee_message','Transmite informația către angajat și solicită confirmare.'],
   ['employee_task','Revino privind sarcina atribuită.'],
   ['employee_deadline','Verifică respectarea termenului stabilit.'],
   ['employee_update','Solicită actualizarea privind activitatea.']
  ],
  task:[
   ['task_followup','Verifică starea sarcinii și următorii pași.'],
   ['task_deadline','Amintește responsabilului despre termenul sarcinii.']
  ],
  general:[
   ['general_followup','Revino asupra subiectului.']
  ]
 };
 let db=null,userId=null,profiles=[],modal=null,activeContext=null,busy=false,ready=false;
 function ensureCloseMotion(){
  if(d.getElementById('vmx-global-close-motion-script'))return;
  const script=d.createElement('script');
  script.id='vmx-global-close-motion-script';
  script.src=new URL('components/modal-close-motion.js?v=20261225-unified-x3',location.href).href;
  (d.head||d.documentElement).appendChild(script);
 }
 function localInputValue(date){
  const x=new Date(date.getTime()-date.getTimezoneOffset()*60000);
  return x.toISOString().slice(0,16);
 }
 function defaultDue(){
  const x=new Date();x.setDate(x.getDate()+1);x.setHours(10,0,0,0);return localInputValue(x);
 }
 function initReminderDateTime(value){
  const parts=(value||defaultDue()).split('T');
  modal.querySelector('#vmx-reminder-date').value=parts[0]||'';
  modal.querySelector('#vmx-reminder-time-value').value=(parts[1]||'10:00').slice(0,5);
  return ()=>modal.querySelector('#vmx-reminder-date').value+'T'+modal.querySelector('#vmx-reminder-time-value').value;
 }
 function entityType(ctx){
  const t=ctx.entityType||'general';
  return ({quotation:'offer',offer:'offer',project:'project',client:'client',form:'form',employee:'employee',task:'task',general:'general'})[t]||'client';
 }
 function sourceType(ctx){
  const t=ctx.sourceType||ctx.entityType||'client';
  return ({offer:'quotation',quotation:'quotation',project:'project',client:'client',form:'form',employee:'employee',task:'task'})[t]||'general';
 }
 function ensureModal(){
  if(modal)return;
  modal=d.createElement('div');modal.id='vmx-reminder-modal';
  modal.style.cssText='position:fixed;inset:0;z-index:100500;background:rgba(15,23,42,.56);display:none;align-items:center;justify-content:center;padding:14px;font:14px Arial,sans-serif';
  modal.innerHTML=`
   <section style="width:min(560px,100%);max-height:92vh;overflow:auto;background:#fff;color:#1c2430;border-radius:16px;padding:20px;box-shadow:0 20px 70px #0004">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px"><div><div style="font-size:11px;letter-spacing:1px;color:#e30613;font-weight:800">VALMEX CRM</div><h2 style="margin:5px 0 0;font-size:20px">Reamintire</h2></div><button type="button" class="modal-close" data-close aria-label="Închide fereastra de reamintire" title="Închide" style="width:36px;height:36px;flex:0 0 36px;font-size:21px;cursor:pointer">×</button></div>
    <div id="vmx-reminder-context" style="font-size:12px;color:#667085;background:#f6f7f9;padding:10px;border-radius:9px;margin-bottom:14px"></div>
    <form id="vmx-reminder-form" novalidate>
     <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Mesaj prestabilit</label>
     <select id="vmx-reminder-template" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;background:#fff"></select>
     <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Mesaj / acțiune</label>
     <textarea id="vmx-reminder-message" required maxlength="700" rows="3" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;resize:vertical"></textarea>
     <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="vmx-reminder-date-field">
       <label for="vmx-reminder-date" style="display:block;font-size:12px;font-weight:700;margin:10px 0 6px;color:#344054">Data reamintirii</label>
       <input id="vmx-reminder-date" type="date" required>
      </div>
      <div class="vmx-reminder-time-field">
       <label for="vmx-reminder-time-value" style="display:block;font-size:12px;font-weight:700;margin:10px 0 6px;color:#344054">Ora reamintirii</label>
       <div class="vmx-time-input-wrap"><input id="vmx-reminder-time-value" type="time" step="300" value="10:00" aria-describedby="vmx-reminder-time-hint" required></div>
       <small id="vmx-reminder-time-hint">Atinge câmpul pentru a deschide ceasul și a selecta ora.</small>
      </div>
      <div style="grid-column:1/-1"><label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Responsabil</label><select id="vmx-reminder-assignee" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;background:#fff"></select></div>
     </div>
     <div id="vmx-reminder-presets" hidden style="margin:12px 0 2px;padding:11px;border:1px solid #edf0f4;border-radius:10px;background:#fafbfc">
      <div style="margin-bottom:8px;color:#475467;font-size:11px;font-weight:800">Când trebuie să sune alarma?</div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">
       <button type="button" data-minutes-before="0" style="min-height:34px;padding:6px 4px;border:1px solid #dce2e9;border-radius:8px;background:#fff;color:#475467;font-size:10px;font-weight:800">La termen</button>
       <button type="button" data-minutes-before="15" style="min-height:34px;padding:6px 4px;border:1px solid #dce2e9;border-radius:8px;background:#fff;color:#475467;font-size:10px;font-weight:800">−15 min</button>
       <button type="button" data-minutes-before="60" style="min-height:34px;padding:6px 4px;border:1px solid #dce2e9;border-radius:8px;background:#fff;color:#475467;font-size:10px;font-weight:800">−1 oră</button>
       <button type="button" data-minutes-before="1440" style="min-height:34px;padding:6px 4px;border:1px solid #dce2e9;border-radius:8px;background:#fff;color:#475467;font-size:10px;font-weight:800">−1 zi</button>
      </div>
      <small id="vmx-reminder-preset-hint" style="display:block;margin-top:7px;color:#7a8593;font-size:10px">Alarma se calculează față de termenul sarcinii. Data și ora pot fi modificate manual.</small>
     </div>
          <style>
      #vmx-reminder-modal .vmx-reminder-date-field input,#vmx-reminder-modal .vmx-time-input-wrap input{width:100%;height:52px;box-sizing:border-box;padding:0 13px;border:1px solid #d0d5dd;border-radius:10px;background:#fff;color:#202938;font:600 17px Arial,sans-serif;outline:none;transition:border-color .15s,box-shadow .15s;accent-color:#e30613}
      #vmx-reminder-modal .vmx-reminder-date-field input:focus,#vmx-reminder-modal .vmx-time-input-wrap input:focus{border-color:#e30613;box-shadow:0 0 0 3px #e3061318}
      #vmx-reminder-modal .vmx-time-input-wrap input{font-size:20px;font-variant-numeric:tabular-nums;cursor:pointer}
      #vmx-reminder-modal #vmx-reminder-time-hint{display:block;margin-top:6px;color:#667085;font-size:11px;line-height:1.4}
     </style>
     <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Titlu reamintire</label>
     <input id="vmx-reminder-title" maxlength="180" required style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px">
     <div id="vmx-reminder-error" role="status" style="min-height:20px;color:#b42318;font-size:12px;margin-top:8px"></div>
     <div style="display:flex;justify-content:flex-end;gap:9px;margin-top:10px;flex-wrap:wrap"><button type="button" data-close style="padding:11px 15px;border:1px solid #d7dce3;border-radius:9px;background:#fff">Anulează</button><button id="vmx-reminder-save" type="button" style="padding:11px 17px;border:0;border-radius:9px;background:#e30613;color:#fff;font-weight:800">Salvează reamintirea</button></div>
    </form>
    <div style="border-top:1px solid #eceff2;margin-top:17px;padding-top:14px"><h3 style="font-size:14px;margin:0 0 10px">Reamintiri existente</h3><div id="vmx-reminder-existing" style="display:grid;gap:8px;color:#667085;font-size:12px">Se încarcă...</div></div>
   </section>`;
  d.body.appendChild(modal);
  modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('[data-close]'))close()});
  modal.querySelector('#vmx-reminder-template').addEventListener('change',()=>{
   const opt=modal.querySelector('#vmx-reminder-template').selectedOptions[0];
   if(opt?.dataset.message){modal.querySelector('#vmx-reminder-message').value=opt.dataset.message;modal.querySelector('#vmx-reminder-title').value=opt.textContent;}
  });
  modal.querySelector('#vmx-reminder-form').addEventListener('submit',save);
  modal.querySelector('#vmx-reminder-save').addEventListener('click',save);
  modal.querySelector('#vmx-reminder-existing').addEventListener('click',updateExisting);
  modal.querySelector('#vmx-reminder-presets').addEventListener('click',event=>{
   const button=event.target.closest('[data-minutes-before]');
   if(!button||!modal.__vmxReminderBaseDue)return;
   const minutes=Number(button.dataset.minutesBefore||0);
   const alarmAt=new Date(modal.__vmxReminderBaseDue.getTime()-minutes*60000);
   if(alarmAt<=new Date()){
    modal.querySelector('#vmx-reminder-error').style.color='#b42318';
    modal.querySelector('#vmx-reminder-error').textContent='Momentul ales este deja în trecut. Alege o alarmă mai apropiată sau „La termen”.';
    return;
   }
   const value=localInputValue(alarmAt).split('T');
   modal.querySelector('#vmx-reminder-date').value=value[0]||'';
   modal.querySelector('#vmx-reminder-time-value').value=(value[1]||'10:00').slice(0,5);
   modal.querySelectorAll('#vmx-reminder-presets [data-minutes-before]').forEach(item=>{
    const active=item===button;
    item.style.borderColor=active?'#e30613':'#dce2e9';
    item.style.background=active?'#fff1f2':'#fff';
    item.style.color=active?'#b42330':'#475467';
    item.setAttribute('aria-pressed',String(active));
   });
   modal.querySelector('#vmx-reminder-error').textContent='';
  });
 }
 async function loadProfiles(){
  const {data,error}=await db.from('profiles').select('id,full_name,role,active').eq('active',true).order('full_name');
  if(error)throw error;profiles=data||[];
 }
 function fillTemplates(type){
  const select=modal.querySelector('#vmx-reminder-template'),items=templates[type]||templates.general;
  select.innerHTML=items.map(([key,message])=>'<option value="'+esc(key)+'" data-message="'+esc(message)+'">'+esc(message)+'</option>').join('')+'<option value="custom" data-message="">Alt mesaj – introdu manual</option>';
  const first=items[0];modal.querySelector('#vmx-reminder-message').value=first[1];modal.querySelector('#vmx-reminder-title').value=first[1].replace(/[.!?]+$/,'');
 }
 async function open(ctx){
  if(!db||!userId)throw new Error('Sesiunea CRM nu este disponibilă.');
  activeContext=ctx||{};ensureModal();const t=entityType(activeContext),st=sourceType(activeContext);
  const assignee=activeContext.assignedTo||((t==='employee')?activeContext.entityId:userId);
  if(!profiles.length)await loadProfiles();
  modal.querySelector('#vmx-reminder-context').textContent=(activeContext.entityLabel||({client:'Client',offer:'Ofertă',project:'Proiect',form:'Formular',employee:'Angajat',task:'Sarcină',general:'Calendar VALMEX'}[t]||'CRM'))+' · '+(activeContext.recordLabel||activeContext.entityId||'Înregistrare nouă');
  fillTemplates(t);
  const presetDue=activeContext.dueAt?new Date(activeContext.dueAt):null;
  const usableBaseDue=presetDue&&!Number.isNaN(presetDue.getTime())&&presetDue>new Date()?presetDue:null;
  const presets=modal.querySelector('#vmx-reminder-presets');
  modal.__vmxReminderBaseDue=t==='task'?usableBaseDue:null;
  presets.hidden=!modal.__vmxReminderBaseDue;
  let defaultOffset=usableBaseDue&&usableBaseDue.getTime()-3600000>new Date().getTime()?60:0;
  let initialAlarm=usableBaseDue?new Date(usableBaseDue.getTime()-defaultOffset*60000):null;
  if(initialAlarm&&initialAlarm<=new Date()){defaultOffset=0;initialAlarm=new Date(usableBaseDue);}
  modal.__vmxReminderDateTimeGetter=initReminderDateTime(initialAlarm?localInputValue(initialAlarm):defaultDue());
  presets.querySelectorAll('[data-minutes-before]').forEach(button=>{
   const active=Number(button.dataset.minutesBefore||0)===defaultOffset;
   button.style.borderColor=active?'#e30613':'#dce2e9';
   button.style.background=active?'#fff1f2':'#fff';
   button.style.color=active?'#b42330':'#475467';
   button.setAttribute('aria-pressed',String(active));
  });
  if(activeContext.templateKey){
   const template=modal.querySelector('#vmx-reminder-template');
   if(Array.from(template.options).some(option=>option.value===activeContext.templateKey)){
    template.value=activeContext.templateKey;
    template.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }
  const assigneeSelect=modal.querySelector('#vmx-reminder-assignee');
  assigneeSelect.innerHTML=profiles.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.full_name||p.id)+'</option>').join('');
  if(!profiles.some(p=>p.id===assignee)&&assignee)assigneeSelect.insertAdjacentHTML('afterbegin','<option value="'+esc(assignee)+'">Responsabil selectat</option>');
  assigneeSelect.value=assignee||userId;
  modal.querySelector('#vmx-reminder-error').textContent='';
  modal.style.display='flex';
  await loadExisting();
 }
 async function loadExisting(){
  const box=modal.querySelector('#vmx-reminder-existing'),ctx=activeContext,t=entityType(ctx);
  box.textContent='Se încarcă...';
  let query=db.from('crm_reminders').select('id,title,message,due_at,status,assigned_to,created_at').eq('entity_type',t);
  query=ctx.entityId?query.eq('entity_id',ctx.entityId):query.is('entity_id',null).eq('source_type',sourceType(ctx));
  const {data,error}=await query.order('due_at',{ascending:true}).limit(20);
  if(error){box.textContent='Nu s-au putut încărca reamintirile: '+error.message;return}
  if(!data?.length){box.textContent='Nu există reamintiri pentru această înregistrare.';return}
  box.innerHTML=data.map(r=>'<div style="border:1px solid #e6e9ee;border-radius:9px;padding:9px"><div style="font-weight:700;color:#263244">'+esc(r.title)+'</div><div style="margin-top:4px">'+esc(r.message)+'</div><div style="margin-top:5px;color:#687386">'+esc(new Date(r.due_at).toLocaleString('ro-RO'))+' · '+esc(r.status)+'</div>'+(r.status==='pending'?'<div style="display:flex;gap:8px;margin-top:7px"><button type="button" data-reminder-complete="'+esc(r.id)+'" style="border:1px solid #d7dce3;background:#fff;border-radius:7px;padding:6px 9px">Efectuată</button><button type="button" data-reminder-cancel="'+esc(r.id)+'" style="border:1px solid #d7dce3;background:#fff;border-radius:7px;padding:6px 9px">Anulează</button></div>':'')+'</div>').join('');
 }
 async function save(e){
  e.preventDefault();if(busy)return;busy=true;
  const saveBtn=modal.querySelector('#vmx-reminder-save'),errorBox=modal.querySelector('#vmx-reminder-error');saveBtn.disabled=true;saveBtn.textContent='Se salvează...';errorBox.textContent='';
  try{
   const ctx=activeContext,t=entityType(ctx),st=sourceType(ctx),value=modal.__vmxReminderDateTimeGetter?modal.__vmxReminderDateTimeGetter():modal.querySelector('#vmx-reminder-date').value+'T'+modal.querySelector('#vmx-reminder-time-value').value;
   const due=new Date(value);if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value.split('T')[1]||''))throw new Error('Alege ora în format 24 de ore.');if(!value||value.startsWith('T')||Number.isNaN(due.getTime())||due<=new Date())throw new Error('Alege o dată și o oră viitoare.');
   const message=modal.querySelector('#vmx-reminder-message').value.trim(),title=modal.querySelector('#vmx-reminder-title').value.trim();
   if(!message||!title)throw new Error('Completează titlul și mesajul reamintirii.');
   const row={
    entity_type:t,entity_id:ctx.entityId||null,source_type:st,client_id:ctx.clientId||null,
    project_id:ctx.projectId||(t==='project'?ctx.entityId:null),
    quotation_id:ctx.quotationId||(t==='offer'?ctx.entityId:null),
    lead_event_id:ctx.leadEventId||(t==='form'?ctx.entityId:null),
    assigned_to:modal.querySelector('#vmx-reminder-assignee').value||null,created_by:userId,
    title,message,template_key:modal.querySelector('#vmx-reminder-template').value,
    due_at:due.toISOString(),status:'pending',target_url:ctx.targetUrl||location.href,
    reminder_kind:t==='employee'?'employee_message':'follow_up',notification_sent:false,notified_at:null
   };
   const {error}=await db.from('crm_reminders').insert(row);if(error)throw error;
   w.dispatchEvent(new CustomEvent('valmex:reminders-updated',{detail:{entityType:t,entityId:ctx.entityId||null}}));
   await loadExisting();errorBox.style.color='#16803c';errorBox.textContent='Reamintirea a fost salvată.';
   modal.__vmxReminderBaseDue=null;modal.querySelector('#vmx-reminder-presets').hidden=true;
   modal.__vmxReminderDateTimeGetter=initReminderDateTime(defaultDue());
  }catch(err){errorBox.style.color='#b42318';errorBox.textContent=err.message||String(err)}
  finally{busy=false;saveBtn.disabled=false;saveBtn.textContent='Salvează reamintirea'}
 }
 async function updateExisting(e){
  const complete=e.target.closest('[data-reminder-complete]'),cancel=e.target.closest('[data-reminder-cancel]');if(!complete&&!cancel)return;
  const id=(complete||cancel).dataset.reminderComplete||(complete?complete.dataset.reminderComplete:cancel.dataset.reminderCancel);
  const status=complete?'completed':'cancelled';
  const {error}=await db.from('crm_reminders').update({status,completed_at:status==='completed'?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq('id',id);
  if(error){modal.querySelector('#vmx-reminder-error').textContent='Actualizarea a eșuat: '+error.message;return}w.dispatchEvent(new CustomEvent('valmex:reminders-updated',{detail:{id:id,status:status}}));await loadExisting();
 }
 async function completeReminder(reminderId){
  if(!reminderId||!db||!userId)throw new Error('Modulul de reamintiri nu este disponibil.');
  const now=new Date().toISOString();
  const {data,error}=await db.from('crm_reminders')
   .update({status:'completed',completed_at:now,updated_at:now})
   .eq('id',reminderId).eq('status','pending').select('id').maybeSingle();
  if(error)throw error;
  if(!data){
   const {data:current,error:readError}=await db.from('crm_reminders').select('status').eq('id',reminderId).maybeSingle();
   if(readError)throw readError;
   if(current?.status!=='completed')throw new Error('Reamintirea nu mai este activă sau nu poate fi modificată.');
  }
  w.dispatchEvent(new CustomEvent('valmex:reminders-updated',{detail:{id:reminderId,status:'completed'}}));
  if(modal&&activeContext)await loadExisting();
  return true;
 }
 function close(){if(modal)modal.style.display='none';activeContext=null}
 function reminderKindLabel(row){
  const map={client:'Client',offer:'Ofertă',quotation:'Ofertă',project:'Proiect',form:'Formular',employee:'Angajat',task:'Sarcină',general:'Calendar'};
  const type=String(row.entity_type||row.source_type||'').toLowerCase();
  const label=map[type]||map[String(row.source_type||'').toLowerCase()]||'CRM';
  return row.reminder_kind==='employee_message'?'Mesaj pentru angajat · '+label:'Reamintire pentru '+label.toLowerCase();
 }
 async function showOpenedReminder(reminderId){
  if(!reminderId||!db||!userId)return;
  const {data:r,error}=await db.from('crm_reminders').select('id,title,message,due_at,status,reminder_kind,entity_type,entity_id,source_type,target_url,project_id,quotation_id,client_id,lead_event_id,notification_sent,notified_at,completed_at').eq('id',reminderId).maybeSingle();
  if(error||!r)return;
  // A previously delivered deep link must not reopen a reminder for an archived CRM record.
  if(r.client_id){
   const {data:client,error:clientError}=await db.from('clients').select('id,deleted_at').eq('id',r.client_id).maybeSingle();
   if(clientError||!client||client.deleted_at)return;
  }
  if(r.project_id){
   const {data:project,error:projectError}=await db.from('projects').select('id,deleted_at,client_id').eq('id',r.project_id).maybeSingle();
   if(projectError||!project||project.deleted_at)return;
   if(project.client_id){
    const {data:parent,error:parentError}=await db.from('clients').select('id,deleted_at').eq('id',project.client_id).maybeSingle();
    if(parentError||!parent||parent.deleted_at)return;
   }
  }
  if(r.entity_type==='task'&&r.entity_id){
   const {data:task,error:taskError}=await db.from('tasks').select('id,status,project_id,client_id').eq('id',r.entity_id).maybeSingle();
   if(taskError||!task||String(task.status||'')==='anulata')return;
   if(task.project_id){
    const {data:taskProject,error:taskProjectError}=await db.from('projects').select('id,deleted_at,client_id').eq('id',task.project_id).maybeSingle();
    if(taskProjectError||!taskProject||taskProject.deleted_at)return;
    if(taskProject.client_id){
     const {data:parent,error:parentError}=await db.from('clients').select('id,deleted_at').eq('id',taskProject.client_id).maybeSingle();
     if(parentError||!parent||parent.deleted_at)return;
    }
   }
   if(task.client_id){
    const {data:taskClient,error:taskClientError}=await db.from('clients').select('id,deleted_at').eq('id',task.client_id).maybeSingle();
    if(taskClientError||!taskClient||taskClient.deleted_at)return;
   }
  }
  if(r.lead_event_id){
   const {data:lead,error:leadError}=await db.from('lead_events').select('id').eq('id',r.lead_event_id).maybeSingle();
   if(leadError||!lead)return;
  }
  if(r.quotation_id){
   const {data:quote,error:quoteError}=await db.from('quotations').select('id,client_id,project_id').eq('id',r.quotation_id).maybeSingle();
   if(quoteError||!quote)return;
   if(quote.client_id){
    const {data:client,error:clientError}=await db.from('clients').select('id,deleted_at').eq('id',quote.client_id).maybeSingle();
    if(clientError||!client||client.deleted_at)return;
   }
   const projectIds=[quote.project_id].filter(Boolean);
   const {data:links,error:linksError}=await db.from('quotation_projects').select('project_id').eq('quotation_id',quote.id);
   if(linksError)return;
   (links||[]).forEach(x=>{if(x.project_id)projectIds.push(x.project_id)});
   if(projectIds.length){
    const {data:projects,error:projectsError}=await db.from('projects').select('id,deleted_at,client_id').in('id',[...new Set(projectIds)]);
    if(projectsError)return;
    const activeProjects=(projects||[]).filter(x=>!x.deleted_at);
    let hasActive= false;
    for(const project of activeProjects){
     if(!project.client_id){hasActive=true;break;}
     const {data:client,error:clientError}=await db.from('clients').select('id,deleted_at').eq('id',project.client_id).maybeSingle();
     if(!clientError&&client&&!client.deleted_at){hasActive=true;break;}
    }
    if(!hasActive)return;
   }
  }
  let panel=d.getElementById('vmx-opened-reminder');
  if(!panel){
   panel=d.createElement('aside');panel.id='vmx-opened-reminder';
   panel.style.cssText='position:fixed;z-index:100400;left:14px;right:14px;bottom:14px;max-width:680px;margin:auto;background:#fff;color:#1c2430;border:1px solid #e1e5eb;border-left:5px solid #e30613;border-radius:13px;padding:15px 52px 15px 16px;box-shadow:0 12px 38px #0003;font:14px/1.45 Arial,sans-serif';
   d.body.appendChild(panel);
  }
  const due=r.due_at?new Date(r.due_at).toLocaleString('ro-RO'):'';
  const renderPanel=()=>{
   const completed=r.status==='completed',cancelled=r.status==='cancelled';
   const state=completed?'Efectuată':cancelled?'Anulată':r.notification_sent?'Notificare trimisă':'În așteptare';
   const stateColor=completed?'#16804b':cancelled?'#778292':r.notification_sent?'#16804b':'#98630a';
   const actions=!completed&&!cancelled
    ?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" id="vmx-opened-reminder-complete" style="min-height:36px;padding:7px 12px;border:1px solid #b9dfc7;border-radius:8px;background:#effaf3;color:#176b3e;font-size:11px;font-weight:800">✓ Marchează ca rezolvată</button><button type="button" id="vmx-opened-reminder-cancel" style="min-height:36px;padding:7px 12px;border:1px solid #e2e6eb;border-radius:8px;background:#fff;color:#667085;font-size:11px;font-weight:800">Anulează</button></div>'
    :'';
   panel.innerHTML='<button type="button" class="modal-close" aria-label="Închide reamintirea" title="Închide" id="vmx-opened-reminder-close" style="position:absolute;right:10px;top:10px;width:36px;height:36px;cursor:pointer;font-size:21px">×</button><div style="font-size:11px;font-weight:800;letter-spacing:.6px;color:#e30613;text-transform:uppercase">'+esc(reminderKindLabel(r))+'</div><div style="font-weight:800;font-size:16px;margin:4px 0 6px;padding-right:20px">'+esc(r.title||'Reamintire VALMEX')+'</div><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r.message||'')+'</div><div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;font-size:12px;color:#667085;margin-top:9px"><span>'+esc(due)+'</span><b style="color:'+stateColor+'">· '+esc(state)+'</b></div><div id="vmx-opened-reminder-error" role="status" style="min-height:0;margin-top:5px;color:#b42318;font-size:11px"></div>'+actions;
   panel.querySelector('#vmx-opened-reminder-close').addEventListener('click',()=>{
    panel.remove();
    try{const u=new URL(location.href);u.searchParams.delete('crm_reminder');history.replaceState({},'',u.pathname+u.search+u.hash)}catch{}
   });
   const completeButton=panel.querySelector('#vmx-opened-reminder-complete');
   const cancelButton=panel.querySelector('#vmx-opened-reminder-cancel');
   const updateStatus=async status=>{
    const buttons=[completeButton,cancelButton].filter(Boolean);
    buttons.forEach(button=>button.disabled=true);
    const errorBox=panel.querySelector('#vmx-opened-reminder-error');
    errorBox.textContent='';
    const now=new Date().toISOString();
    const payload=status==='completed'
     ?{status:'completed',completed_at:now,updated_at:now,claimed_at:null}
     :{status:'cancelled',completed_at:null,updated_at:now,claimed_at:null};
    const {error:updateError}=await db.from('crm_reminders').update(payload).eq('id',r.id);
    if(updateError){
     errorBox.textContent='Actualizarea nu a reușit: '+updateError.message;
     buttons.forEach(button=>button.disabled=false);
     return;
    }
    r.status=status;
    if(status==='completed'){
     r.completed_at=now;
     w.dispatchEvent(new CustomEvent('valmex:reminders-updated',{detail:{id:r.id,status:status}}));
     panel.remove();
     try{const u=new URL(location.href);u.searchParams.delete('crm_reminder');history.replaceState({},'',u.pathname+u.search+u.hash)}catch{}
     return;
    }
    w.dispatchEvent(new CustomEvent('valmex:reminders-updated',{detail:{id:r.id,status:status}}));
    renderPanel();
   };
   completeButton?.addEventListener('click',()=>updateStatus('completed').catch(error=>{
    const box=panel.querySelector('#vmx-opened-reminder-error');if(box)box.textContent=error.message||String(error);
   }));
   cancelButton?.addEventListener('click',()=>updateStatus('cancelled').catch(error=>{
    const box=panel.querySelector('#vmx-opened-reminder-error');if(box)box.textContent=error.message||String(error);
   }));
  };
  renderPanel();
 }
 function init(options){
  db=options?.db||w.VALMEX_DB||w.supabaseDb||null;userId=options?.userId||null;
  if(!db||!userId)return false;
  ensureCloseMotion();
  if(ready)return true;ready=true;
  d.addEventListener('click',e=>{
   const btn=e.target.closest('[data-vmx-reminder]');if(!btn)return;
   e.preventDefault();const ds=btn.dataset;
   open({entityType:ds.entityType,sourceType:ds.sourceType,entityId:ds.entityId,clientId:ds.clientId,projectId:ds.projectId,quotationId:ds.quotationId,leadEventId:ds.leadEventId,assignedTo:ds.assignedTo,targetUrl:ds.targetUrl,entityLabel:ds.entityLabel,recordLabel:ds.recordLabel,dueAt:ds.dueAt||null}).catch(err=>{alert(err.message||String(err))});
  });
  const openedId=new URLSearchParams(location.search).get('crm_reminder');
  if(openedId)showOpenedReminder(openedId).catch(err=>console.warn('Nu s-a putut afișa reamintirea deschisă:',err));
  return true;
 }
 w.VALMEX_REMINDERS=Object.freeze({init,open,showReminder:showOpenedReminder,completeReminder});
})(window,document);
