(function(w,d){'use strict';
const labels={chat:'Chat VALMEX',lead:'Solicitări website',offer:'Oferte',followup:'Reveniri',task:'Sarcini',project:'Proiecte'};
async function mount(ctx){
 const host=d.querySelector('.vm-content'),db=w.VALMEX_DB,user=ctx.session.user;if(!host||!db)return;
 host.innerHTML='<div class="vm-head"><div><div class="vm-eyebrow">CONTUL MEU</div><h1>Setări personale</h1><p class="vm-sub">Gestionează preferințele și permisiunea notificărilor pentru contul tău.</p></div></div><section class="vm-card" style="margin-bottom:14px"><h2>Fotografie de profil</h2><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:12px"><div id="vms-avatar-preview" style="width:76px;height:76px;border-radius:50%;background:#20242c;color:white;display:grid;place-items:center;font-size:28px;font-weight:700;overflow:hidden">V</div><div><input id="vms-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" style="display:block;max-width:100%;margin-bottom:8px"><button class="vm-btn" id="vms-avatar-upload" type="button">Încarcă fotografia</button><small id="vms-avatar-status" style="display:block;margin-top:8px;color:#667085">JPG, PNG sau WebP · maximum 3 MB.</small></div></div></section><section class="vm-card" style="margin-bottom:14px"><h2>Preferințe notificări</h2><p>Activează sau dezactivează separat fiecare categorie de notificări.</p><div id="vms-prefs" style="margin-top:12px">Se încarcă preferințele…</div><small id="vms-save" style="display:block;margin-top:10px;color:#667085"></small></section><section class="vm-card" style="margin-bottom:14px"><h2>Schimbă parola</h2><p>Folosește o parolă nouă de minimum 8 caractere.</p><div style="display:grid;gap:10px;max-width:420px;margin-top:14px"><input id="vms-new-password" type="password" autocomplete="new-password" placeholder="Parola nouă" style="padding:11px;border:1px solid #ddd;border-radius:7px"><input id="vms-confirm-password" type="password" autocomplete="new-password" placeholder="Confirmă parola nouă" style="padding:11px;border:1px solid #ddd;border-radius:7px"><div><button class="vm-btn" id="vms-change-password" type="button">Schimbă parola</button></div><small id="vms-password-status" style="color:#667085"></small></div></section><section class="vm-card"><h2>Notificări Push pe acest dispozitiv</h2><p>Permisiunea browserului și înregistrarea dispozitivului sunt gestionate separat de preferințele pe categorii.</p><div id="vms-push-status" style="margin:14px 0;padding:12px;background:#f6f7f9;border-radius:9px">Se verifică starea…</div><div class="vm-actions"><button class="vm-btn" id="vms-enable">Activează / Reactivează Push</button><button class="vm-btn secondary" id="vms-refresh">Verifică din nou</button></div><small id="vms-push-help" style="display:block;margin-top:10px;color:#667085;line-height:1.5">La apăsare, browserul poate solicita acordul pentru notificări. Alegerea este făcută de utilizator.</small></section>';
const switchStyle=d.createElement('style');switchStyle.textContent='.vms-switch{position:relative;display:inline-flex;width:48px;height:28px;flex:none}.vms-switch input{position:absolute;opacity:0;width:1px;height:1px}.vms-switch-track{position:absolute;inset:0;border-radius:20px;background:#c9cdd3;transition:background .2s;cursor:pointer}.vms-switch-track:before{content:"";position:absolute;width:22px;height:22px;left:3px;top:3px;background:white;border-radius:50%;box-shadow:0 1px 3px #0003;transition:transform .2s}.vms-switch input:checked+.vms-switch-track{background:#e30613}.vms-switch input:checked+.vms-switch-track:before{transform:translateX(20px)}.vms-switch input:focus-visible+.vms-switch-track{outline:2px solid #222;outline-offset:2px}.vms-switch input:disabled+.vms-switch-track{opacity:.55}';d.head.appendChild(switchStyle);
 const avatarBox=d.getElementById('vms-avatar-preview');
 const avatarStatus=d.getElementById('vms-avatar-status');
 const avatarInput=d.getElementById('vms-avatar-file');
 const avatarInitials=(ctx.profile?.full_name||user.user_metadata?.full_name||user.email||'V').trim().split(/\\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'V';
 avatarBox.textContent=avatarInitials;
 let currentAvatarPath=null;
 async function showAvatar(path){
  if(!path){avatarBox.textContent=avatarInitials;return null;}
  const {data,error}=await db.storage.from('valmex-profile-photos').createSignedUrl(path,3600);
  if(error||!data?.signedUrl)throw new Error(error?.message||'Linkul fotografiei nu a putut fi generat.');
  avatarBox.innerHTML='<img alt="Fotografie de profil" src="'+data.signedUrl+'" style="width:100%;height:100%;object-fit:cover">';
  return data.signedUrl;
 }
 const {data:profileRow,error:profileReadError}=await db.from('profiles').select('avatar_path').eq('id',user.id).maybeSingle();
 if(profileReadError)avatarStatus.textContent='Fotografia existentă nu a putut fi verificată: '+profileReadError.message;
 else if(profileRow?.avatar_path){currentAvatarPath=profileRow.avatar_path;try{await showAvatar(currentAvatarPath);}catch(e){avatarStatus.textContent='Fotografia este salvată, dar previzualizarea nu este disponibilă: '+e.message;}}
 d.getElementById('vms-avatar-upload').addEventListener('click',async()=>{
  const file=avatarInput.files&&avatarInput.files[0],btn=d.getElementById('vms-avatar-upload');
  if(!file){avatarStatus.textContent='Selectează mai întâi o fotografie.';return;}
  if(['image/jpeg','image/png','image/webp'].indexOf(file.type)<0){avatarStatus.textContent='Format neacceptat. Folosește JPG, PNG sau WebP.';return;}
  if(file.size>3*1024*1024){avatarStatus.textContent='Fotografia depășește limita de 3 MB.';return;}
  btn.disabled=true;avatarStatus.textContent='Se încarcă și se salvează fotografia…';
  let uploadedPath=null,profileSaved=false;
  try{
   const {data:{session},error:sessionError}=await db.auth.getSession();
   if(sessionError||!session)throw new Error('Sesiunea a expirat. Autentifică-te din nou.');
   const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   uploadedPath=user.id+'/avatar-'+Date.now()+'.'+ext;
   const {error:uploadError}=await db.storage.from('valmex-profile-photos').upload(uploadedPath,file,{upsert:false,contentType:file.type,cacheControl:'3600'});
   if(uploadError)throw uploadError;
   const {error:updateError}=await db.rpc('set_my_avatar_path',{p_path:uploadedPath});
   if(updateError)throw updateError;
   profileSaved=true;
   const {data:verified,error:verifyError}=await db.from('profiles').select('avatar_path').eq('id',user.id).single();
   if(verifyError)throw verifyError;
   if(verified?.avatar_path!==uploadedPath)throw new Error('Baza de date nu a confirmat salvarea fotografiei.');
   currentAvatarPath=uploadedPath;
   try{
    const signedUrl=await showAvatar(uploadedPath);
    const shellAvatar=d.querySelector('.vm-avatar');
    if(shellAvatar&&signedUrl)shellAvatar.innerHTML='<img alt="" src="'+signedUrl+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
    avatarStatus.textContent='Fotografia a fost salvată și verificată în profil.';
   }catch(previewError){avatarStatus.textContent='Fotografia a fost salvată în profil, dar previzualizarea nu este disponibilă: '+previewError.message;}
   if(profileRow?.avatar_path&&profileRow.avatar_path!==uploadedPath){
    const {error:removeOldError}=await db.storage.from('valmex-profile-photos').remove([profileRow.avatar_path]);
    if(removeOldError)console.warn('Fotografia anterioară nu a putut fi ștearsă:',removeOldError.message);
   }
   if(profileRow)profileRow.avatar_path=uploadedPath;
  }catch(e){
   if(uploadedPath&&!profileSaved){const {error:cleanupError}=await db.storage.from('valmex-profile-photos').remove([uploadedPath]);if(cleanupError)console.warn('Fișierul încărcat temporar nu a putut fi șters:',cleanupError.message);}
   avatarStatus.textContent='Fotografia nu a putut fi salvată: '+(e.message||String(e));
  }finally{btn.disabled=false;avatarInput.value='';}
 });
 const keys=Object.keys(labels);let prefs={chat:true,lead:true,offer:true,followup:true,task:true,project:true,push_enabled:true};
 async function loadPrefs(){const {data,error}=await db.from('crm_notification_preferences').select('chat,lead,offer,followup,task,project,push_enabled').eq('user_id',user.id).maybeSingle();if(error){d.getElementById('vms-prefs').textContent='Nu s-au putut citi preferințele: '+error.message;return;}if(data)prefs={...prefs,...data};renderPrefs();}
 function renderPrefs(){const switchRow=(key,label,strong)=>'<label class="vms-switch-row" style="display:flex;align-items:center;justify-content:space-between;gap:15px;padding:13px 2px;border-bottom:1px solid #edf0f3;font-size:13px;'+(strong?'font-weight:700;':'')+'"><span>'+label+'</span><span class="vms-switch"><input type="checkbox" role="switch" data-pref="'+key+'" '+(prefs[key]?'checked':'')+'><span class="vms-switch-track"></span></span></label>';d.getElementById('vms-prefs').innerHTML=keys.map(k=>switchRow(k,labels[k],false)).join('')+switchRow('push_enabled','Permite notificări Push',true);d.querySelectorAll('[data-pref]').forEach(el=>el.addEventListener('change',async()=>{const key=el.dataset.pref;el.disabled=true;prefs[key]=el.checked;const status=d.getElementById('vms-save');status.textContent='Se salvează…';const {error}=await db.from('crm_notification_preferences').upsert({user_id:user.id,...prefs,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error){prefs[key]=!el.checked;el.checked=!el.checked;status.textContent='Eroare la salvare: '+error.message;}else status.textContent='Preferințele au fost salvate.';el.disabled=false;}));}
 async function pushStatus(){const box=d.getElementById('vms-push-status');let permission=('Notification'in w)?Notification.permission:'unsupported';let state=permission==='granted'?'Permisiune browser: acordată':permission==='denied'?'Permisiune browser: blocată în setările browserului':permission==='default'?'Permisiune browser: încă neacordată':'Browserul nu suportă notificări';let count=0;try{const {count:n,error}=await db.from('crm_fcm_devices').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('active',true);if(!error)count=n||0;}catch(e){}box.textContent=state+' · Dispozitive Push active înregistrate: '+count;box.style.color=permission==='granted'&&count?'#187044':'#8a4b12';}
 d.getElementById('vms-enable').addEventListener('click',async()=>{const btn=d.getElementById('vms-enable');btn.disabled=true;try{if(w.VALMEX_FCM&&w.VALMEX_FCM.activate){await w.VALMEX_FCM.activate();}else{throw Error('Modulul de înregistrare Push nu este încărcat. Reîncarcă pagina și încearcă din nou.');}}catch(e){alert(e.message||String(e));}finally{btn.disabled=false;await pushStatus();}});
 d.getElementById('vms-change-password').addEventListener('click',async()=>{const a=d.getElementById('vms-new-password'),b=d.getElementById('vms-confirm-password'),status=d.getElementById('vms-password-status'),btn=d.getElementById('vms-change-password');const p=a.value;if(p.length<8){status.textContent='Parola trebuie să conțină cel puțin 8 caractere.';return;}if(p!==b.value){status.textContent='Parolele nu coincid.';return;}btn.disabled=true;status.textContent='Se actualizează parola…';try{const {error}=await db.auth.updateUser({password:p});if(error)throw error;a.value='';b.value='';status.textContent='Parola a fost schimbată cu succes.';}catch(e){status.textContent='Parola nu a putut fi schimbată: '+(e.message||String(e));}finally{btn.disabled=false;}});
 d.getElementById('vms-refresh').addEventListener('click',pushStatus);await loadPrefs();await pushStatus();
}
w.VALMEX_PERSONAL_SETTINGS={mount};
})(window,document);