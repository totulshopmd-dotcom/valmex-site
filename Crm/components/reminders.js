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
 function localInputValue(date){
  const x=new Date(date.getTime()-date.getTimezoneOffset()*60000);
  return x.toISOString().slice(0,16);
 }
 function defaultDue(){
  const x=new Date();x.setDate(x.getDate()+1);x.setHours(10,0,0,0);return localInputValue(x);
 }
 function initOfferTimeDrum(value){
  const dateInput=modal.querySelector('#vmx-reminder-offer-date'),parts=(value||defaultDue()).split('T'),time=(parts[1]||'10:00').split(':');
  dateInput.value=parts[0];const state={hour:Number(time[0])||10,minute:Number(time[1])||0},drums={};
  const ITEM=38,STEP=20;
  function make(key,count){
   const el=modal.querySelector('[data-drum="'+key+'"]'),win=el.querySelector('.vmx-drum-window'),cyl=el.querySelector('.vmx-drum-items'),radius=ITEM/2/Math.tan(STEP*Math.PI/180),items=[];
   cyl.innerHTML='';cyl.style.transform='translateZ('+(-radius)+'px)';
   for(let n=-5;n<=5;n++){const node=d.createElement('div');node.className='vmx-drum-item';cyl.appendChild(node);items.push(node);}
   const o={key,count,el,win,cyl,items,v:state[key],velocity:0,mode:'rest',drag:null,target:null};
   o.value=()=>((Math.round(o.v)%count)+count)%count;
   o.paint=()=>{const base=Math.round(o.v);items.forEach((node,i)=>{const idx=base+i-5,angle=(o.v-idx)*STEP,visible=Math.abs(angle)<=88;node.style.visibility=visible?'visible':'hidden';if(!visible)return;node.textContent=String((idx%count+count)%count).padStart(2,'0');node.style.transform='rotateX('+angle+'deg) translateZ('+radius+'px)';node.style.opacity=(.16+.84*Math.pow(Math.max(0,Math.cos(angle*Math.PI/180)),3)).toFixed(2);node.classList.toggle('selected',Math.abs(angle)<STEP/2);});state[key]=o.value();};
   o.step=n=>{o.v+=n;o.mode='snap';o.target=Math.round(o.v);o.velocity=0;animate();};
   win.addEventListener('pointerdown',e=>{if(e.button>0)return;win.setPointerCapture(e.pointerId);o.drag={y:e.clientY,lastY:e.clientY,lastT:performance.now(),velocity:0};o.mode='drag';o.velocity=0;});
   win.addEventListener('pointermove',e=>{if(!o.drag)return;const now=performance.now(),dt=Math.max(.001,(now-o.drag.lastT)/1000),dy=e.clientY-o.drag.lastY,inst=-dy/ITEM/dt;o.drag.velocity=o.drag.velocity*.6+inst*.4;o.v-=(e.clientY-o.drag.y)/ITEM;o.drag.lastY=e.clientY;o.drag.lastT=now;o.paint();});
   const release=()=>{if(!o.drag)return;o.velocity=Math.max(-36,Math.min(36,o.drag.velocity));o.drag=null;o.mode=Math.abs(o.velocity)>1.5?'coast':'snap';o.target=null;animate();};
   win.addEventListener('pointerup',release);win.addEventListener('pointercancel',release);
   win.addEventListener('wheel',e=>{e.preventDefault();o.velocity+=(e.deltaY>0?1:-1)*5;o.mode='coast';animate();},{passive:false});
   el.querySelector('[data-step="up"]').onclick=()=>o.step(-1);el.querySelector('[data-step="down"]').onclick=()=>o.step(1);
   el.tabIndex=0;el.setAttribute('role','spinbutton');el.setAttribute('aria-label',key==='hour'?'Ora':'Minute');
   el.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();o.step(e.key==='ArrowUp'?-1:1);}});
   o.paint();drums[key]=o;
  }
  let raf=0,lastTime=0;
  function animate(){if(raf)return;lastTime=performance.now();raf=requestAnimationFrame(function frame(now){const dt=Math.min(.034,(now-lastTime)/1000);lastTime=now;let active=false;Object.values(drums).forEach(o=>{if(o.mode==='coast'){o.v+=o.velocity*dt;o.velocity*=Math.pow(.055,dt);if(Math.abs(o.velocity)<2){o.mode='snap';o.target=Math.round(o.v+o.velocity*.1);}}else if(o.mode==='snap'){const target=o.target===null?Math.round(o.v):o.target;o.velocity+=(-230*(o.v-target)-26*o.velocity)*dt;o.v+=o.velocity*dt;if(Math.abs(o.velocity)<.025&&Math.abs(o.v-target)<.003){o.v=target;o.velocity=0;o.mode='rest';o.target=null;}}if(o.mode!=='rest')active=true;o.paint();});if(active)raf=requestAnimationFrame(frame);else raf=0;});}
  make('hour',24);make('minute',60);
  return ()=>dateInput.value+'T'+String(drums.hour.value()).padStart(2,'0')+':'+String(drums.minute.value()).padStart(2,'0');
 }
 function entityType(ctx){
  const t=ctx.entityType||'general';
  return ({quotation:'offer',offer:'offer',project:'project',client:'client',form:'form',employee:'employee',task:'task'})[t]||'client';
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
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px"><div><div style="font-size:11px;letter-spacing:1px;color:#e30613;font-weight:800">VALMEX CRM</div><h2 style="margin:5px 0 0;font-size:20px">Reamintire</h2></div><button type="button" data-close style="border:0;background:#f0f1f3;border-radius:50%;width:36px;height:36px;font-size:21px">×</button></div>
    <div id="vmx-reminder-context" style="font-size:12px;color:#667085;background:#f6f7f9;padding:10px;border-radius:9px;margin-bottom:14px"></div>
    <form id="vmx-reminder-form">
     <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Mesaj prestabilit</label>
     <select id="vmx-reminder-template" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;background:#fff"></select>
     <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Mesaj / acțiune</label>
     <textarea id="vmx-reminder-message" required maxlength="700" rows="3" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;resize:vertical"></textarea>
     <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div id="vmx-reminder-native-time"><label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Data și ora</label><input id="vmx-reminder-date" type="datetime-local" required style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px"></div>
      <div id="vmx-reminder-offer-time" hidden style="grid-column:1/-1">
       <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Data reamintirii</label>
       <input id="vmx-reminder-offer-date" type="date" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;border:1px solid #d7dce3;border-radius:10px;background:#fff">
       <label style="display:block;font-size:12px;font-weight:700;margin:12px 0 6px">Ora reamintirii</label>
       <div class="vmx-time-drum" aria-label="Selectarea orei reamintirii">
        <div class="vmx-drum" data-drum="hour"><button type="button" data-step="up" aria-label="Ora precedentă">⌃</button><div class="vmx-drum-window"><div class="vmx-drum-items"></div></div><button type="button" data-step="down" aria-label="Ora următoare">⌄</button><small>ORĂ</small></div>
        <span class="vmx-drum-colon">:</span>
        <div class="vmx-drum" data-drum="minute"><button type="button" data-step="up" aria-label="Minut precedent">⌃</button><div class="vmx-drum-window"><div class="vmx-drum-items"></div></div><button type="button" data-step="down" aria-label="Minut următor">⌄</button><small>MINUTE</small></div>
       </div>
      </div>
      <div><label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Responsabil</label><select id="vmx-reminder-assignee" style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px;background:#fff"></select></div>
     </div>
          <style>
      #vmx-reminder-modal .vmx-time-drum{display:flex;align-items:center;justify-content:center;gap:18px;padding:16px;background:linear-gradient(145deg,#fff,#f3f5f8);border:1px solid #e2e6ec;border-radius:18px;box-shadow:inset 0 1px 3px #fff,0 8px 22px #1720330d}
      #vmx-reminder-modal .vmx-drum{width:112px;display:flex;flex-direction:column;align-items:center;gap:5px;position:relative;outline:none}
      #vmx-reminder-modal .vmx-drum button{width:100%;height:30px;border:1px solid #e5e8ed;border-radius:9px;background:#f0f2f5;color:#657080;font-size:19px;font-weight:800;line-height:1}
      #vmx-reminder-modal .vmx-drum button:active{background:#e30613;color:#fff}
      #vmx-reminder-modal .vmx-drum-window{height:190px;width:100%;overflow:hidden;perspective:560px;perspective-origin:50% 50%;position:relative;touch-action:none;cursor:ns-resize;mask-image:linear-gradient(transparent,#000 22%,#000 78%,transparent)}
      #vmx-reminder-modal .vmx-drum-window:after{content:"";position:absolute;left:4px;right:4px;top:50%;height:40px;transform:translateY(-50%);border-top:1px solid #e3061340;border-bottom:1px solid #e3061340;background:#e306130b;border-radius:9px;pointer-events:none}
      #vmx-reminder-modal .vmx-drum-items{position:absolute;left:0;right:0;top:50%;height:0;transform-style:preserve-3d;transform-origin:50% 50%}
      #vmx-reminder-modal .vmx-drum-item{position:absolute;left:0;right:0;top:-19px;height:38px;display:grid;place-items:center;font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;color:#7d8794;backface-visibility:hidden;user-select:none}
      #vmx-reminder-modal .vmx-drum-item.selected{font-size:32px;color:#e30613;font-weight:850}
      #vmx-reminder-modal .vmx-drum small{font-size:10px;font-weight:800;letter-spacing:1.2px;color:#788392}
      #vmx-reminder-modal .vmx-drum-colon{font-size:34px;font-weight:850;color:#e30613;margin-top:-12px}
      @media(max-width:480px){#vmx-reminder-modal .vmx-time-drum{padding:12px 6px;gap:9px}#vmx-reminder-modal .vmx-drum{width:88px}#vmx-reminder-modal .vmx-drum-window{height:170px}}
     </style>
     <label style="display:block;font-size:12px;font-weight:700;margin:10px 0 5px">Titlu reamintire</label>
     <input id="vmx-reminder-title" maxlength="180" required style="width:100%;padding:11px;border:1px solid #d7dce3;border-radius:9px">
     <div id="vmx-reminder-error" role="status" style="min-height:20px;color:#b42318;font-size:12px;margin-top:8px"></div>
     <div style="display:flex;justify-content:flex-end;gap:9px;margin-top:10px;flex-wrap:wrap"><button type="button" data-close style="padding:11px 15px;border:1px solid #d7dce3;border-radius:9px;background:#fff">Anulează</button><button id="vmx-reminder-save" type="submit" style="padding:11px 17px;border:0;border-radius:9px;background:#e30613;color:#fff;font-weight:800">Salvează reamintirea</button></div>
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
  modal.querySelector('#vmx-reminder-existing').addEventListener('click',updateExisting);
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
  modal.querySelector('#vmx-reminder-context').textContent=(activeContext.entityLabel||({client:'Client',offer:'Ofertă',project:'Proiect',form:'Formular',employee:'Angajat',task:'Sarcină'}[t]||'CRM'))+' · '+(activeContext.recordLabel||activeContext.entityId||'Înregistrare nouă');
  fillTemplates(t);
  const isOffer=t==='offer';
  modal.querySelector('#vmx-reminder-native-time').hidden=isOffer;
  modal.querySelector('#vmx-reminder-date').required=!isOffer;
  modal.querySelector('#vmx-reminder-offer-time').hidden=!isOffer;
  modal.querySelector('#vmx-reminder-offer-date').required=isOffer;
  modal.__vmxOfferTimeGetter=isOffer?initOfferTimeDrum(defaultDue()):null;
  if(!isOffer)modal.querySelector('#vmx-reminder-date').value=defaultDue();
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
  const {data,error}=await db.from('crm_reminders').select('id,title,message,due_at,status,assigned_to,created_at').eq('entity_type',t).eq('entity_id',ctx.entityId).order('due_at',{ascending:true}).limit(20);
  if(error){box.textContent='Nu s-au putut încărca reamintirile: '+error.message;return}
  if(!data?.length){box.textContent='Nu există reamintiri pentru această înregistrare.';return}
  box.innerHTML=data.map(r=>'<div style="border:1px solid #e6e9ee;border-radius:9px;padding:9px"><div style="font-weight:700;color:#263244">'+esc(r.title)+'</div><div style="margin-top:4px">'+esc(r.message)+'</div><div style="margin-top:5px;color:#687386">'+esc(new Date(r.due_at).toLocaleString('ro-RO'))+' · '+esc(r.status)+'</div>'+(r.status==='pending'?'<div style="display:flex;gap:8px;margin-top:7px"><button type="button" data-reminder-complete="'+esc(r.id)+'" style="border:1px solid #d7dce3;background:#fff;border-radius:7px;padding:6px 9px">Efectuată</button><button type="button" data-reminder-cancel="'+esc(r.id)+'" style="border:1px solid #d7dce3;background:#fff;border-radius:7px;padding:6px 9px">Anulează</button></div>':'')+'</div>').join('');
 }
 async function save(e){
  e.preventDefault();if(busy)return;busy=true;
  const saveBtn=modal.querySelector('#vmx-reminder-save'),errorBox=modal.querySelector('#vmx-reminder-error');saveBtn.disabled=true;saveBtn.textContent='Se salvează...';errorBox.textContent='';
  try{
   const ctx=activeContext,t=entityType(ctx),st=sourceType(ctx),value=t==='offer'?(modal.__vmxOfferTimeGetter?modal.__vmxOfferTimeGetter():modal.querySelector('#vmx-reminder-offer-date').value+'T10:00'):modal.querySelector('#vmx-reminder-date').value;
   const due=new Date(value);if(!value||value.startsWith('T')||Number.isNaN(due.getTime())||due<=new Date())throw new Error('Alege o dată și o oră viitoare.');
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
   await loadExisting();errorBox.style.color='#16803c';errorBox.textContent='Reamintirea a fost salvată.';
   if(t==='offer')modal.__vmxOfferTimeGetter=initOfferTimeDrum(defaultDue());else modal.querySelector('#vmx-reminder-date').value=defaultDue();
  }catch(err){errorBox.style.color='#b42318';errorBox.textContent=err.message||String(err)}
  finally{busy=false;saveBtn.disabled=false;saveBtn.textContent='Salvează reamintirea'}
 }
 async function updateExisting(e){
  const complete=e.target.closest('[data-reminder-complete]'),cancel=e.target.closest('[data-reminder-cancel]');if(!complete&&!cancel)return;
  const id=(complete||cancel).dataset.reminderComplete||(complete?complete.dataset.reminderComplete:cancel.dataset.reminderCancel);
  const status=complete?'completed':'cancelled';
  const {error}=await db.from('crm_reminders').update({status,completed_at:status==='completed'?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq('id',id);
  if(error){modal.querySelector('#vmx-reminder-error').textContent='Actualizarea a eșuat: '+error.message;return}await loadExisting();
 }
 function close(){if(modal)modal.style.display='none';activeContext=null}
 function reminderKindLabel(row){
  const map={client:'Client',offer:'Ofertă',quotation:'Ofertă',project:'Proiect',form:'Formular',employee:'Angajat',task:'Sarcină'};
  const type=String(row.entity_type||row.source_type||'').toLowerCase();
  const label=map[type]||map[String(row.source_type||'').toLowerCase()]||'CRM';
  return row.reminder_kind==='employee_message'?'Mesaj pentru angajat · '+label:'Reamintire pentru '+label.toLowerCase();
 }
 async function showOpenedReminder(reminderId){
  if(!reminderId||!db||!userId)return;
  const {data:r,error}=await db.from('crm_reminders').select('id,title,message,due_at,status,reminder_kind,entity_type,entity_id,source_type,target_url,project_id,quotation_id,client_id,lead_event_id').eq('id',reminderId).maybeSingle();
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
   if(taskError||!task||['finalizata','anulata'].includes(String(task.status||'')))return;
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
  panel.innerHTML='<button type="button" aria-label="Închide reamintirea" id="vmx-opened-reminder-close" style="position:absolute;right:10px;top:10px;width:34px;height:34px;border:0;border-radius:50%;background:#f0f1f3;color:#263244;font-size:22px;cursor:pointer">×</button><div style="font-size:11px;font-weight:800;letter-spacing:.6px;color:#e30613;text-transform:uppercase">'+esc(reminderKindLabel(r))+'</div><div style="font-weight:800;font-size:16px;margin:4px 0 6px">'+esc(r.title||'Reamintire VALMEX')+'</div><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r.message||'')+'</div><div style="font-size:12px;color:#667085;margin-top:8px">'+esc(due)+(r.status==='completed'?' · Efectuată':r.status==='cancelled'?' · Anulată':' · În așteptare')+'</div>';
  panel.querySelector('#vmx-opened-reminder-close').addEventListener('click',()=>{
   panel.remove();
   try{const u=new URL(location.href);u.searchParams.delete('crm_reminder');history.replaceState({},'',u.pathname+u.search+u.hash)}catch{}
  });
 }
 function init(options){
  db=options?.db||w.VALMEX_DB||w.supabaseDb||null;userId=options?.userId||null;
  if(!db||!userId)return false;
  if(ready)return true;ready=true;
  d.addEventListener('click',e=>{
   const btn=e.target.closest('[data-vmx-reminder]');if(!btn)return;
   e.preventDefault();const ds=btn.dataset;
   open({entityType:ds.entityType,sourceType:ds.sourceType,entityId:ds.entityId,clientId:ds.clientId,projectId:ds.projectId,quotationId:ds.quotationId,leadEventId:ds.leadEventId,assignedTo:ds.assignedTo,targetUrl:ds.targetUrl,entityLabel:ds.entityLabel,recordLabel:ds.recordLabel}).catch(err=>{alert(err.message||String(err))});
  });
  const openedId=new URLSearchParams(location.search).get('crm_reminder');
  if(openedId)showOpenedReminder(openedId).catch(err=>console.warn('Nu s-a putut afișa reamintirea deschisă:',err));
  return true;
 }
 w.VALMEX_REMINDERS=Object.freeze({init,open});
})(window,document);
