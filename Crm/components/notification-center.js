(function(w,d){'use strict';
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const labels={chat:'Chat',lead:'Lead',offer:'Ofertă',followup:'Revenire',task:'Sarcină',project:'Proiect',system:'Sistem'};
async function mount(ctx){
 const content=d.querySelector('.vm-content');if(!content)return;
 content.innerHTML='<section class="vm-card" style="margin-bottom:16px"><h2>Notificări VALMEX</h2><p>Feed sincronizat al alertelor CRM.</p><div id="vmn-status" style="margin-top:10px;color:#777">Se încarcă…</div><div id="vmn-filters" class="vm-actions" style="margin:14px 0"><button class="vm-btn secondary" data-filter="all">Toate</button><button class="vm-btn secondary" data-filter="unread">Necitite</button></div><div id="vmn-list"></div></section>';
 const db=w.VALMEX_DB;if(!db){document.getElementById('vmn-status').textContent='Clientul Supabase nu este disponibil.';return;}
 let filter='all',data=[];
 async function load(){const status=d.getElementById('vmn-status');status.textContent='Se încarcă notificările…';
  const {data:rows,error}=await db.from('crm_notifications').select('id,event_type,title,body,target_url,created_at,read_at').order('created_at',{ascending:false}).limit(100);
  if(error){status.textContent='Feed indisponibil. Dacă migrarea nu a fost aplicată în Supabase, tabelul nu există încă. '+error.message;return;}
  data=rows||[];render();
 }
 function render(){const list=d.getElementById('vmn-list'),status=d.getElementById('vmn-status');if(!list)return;
 const unread=data.filter(x=>!x.read_at).length;status.textContent=data.length+' notificări · '+unread+' necitite';
 const rows=data.filter(x=>filter==='all'||!x.read_at);list.innerHTML=rows.length?rows.map(x=>'<article style="border:1px solid #eee;border-radius:10px;padding:14px;margin:9px 0;background:'+(x.read_at?'#fff':'#fff8f8')+'"><div style="display:flex;gap:10px;justify-content:space-between;align-items:start"><div><span style="font-size:10px;color:#e30613;font-weight:bold">'+esc(labels[x.event_type]||x.event_type)+'</span><h3 style="margin:5px 0;font-size:14px">'+esc(x.title)+'</h3><p style="color:#666;font-size:12px;line-height:1.5">'+esc(x.body)+'</p><small style="color:#888">'+esc(new Date(x.created_at).toLocaleString('ro-MD'))+'</small></div>'+(x.read_at?'':'<button class="vm-btn secondary" data-read="'+esc(x.id)+'">Marchează citită</button>')+'</div>'+(x.target_url?'<a class="vm-btn secondary" style="display:inline-block;margin-top:10px" href="'+esc(x.target_url)+'">Deschide</a>':'')+'</article>').join(''):'<div class="vm-empty"><strong>Nu există notificări în această listă</strong><p>Evenimentele vor apărea aici după conectarea surselor.</p></div>';
 list.querySelectorAll('[data-read]').forEach(b=>b.addEventListener('click',async()=>{b.disabled=true;const {error}=await db.from('crm_notifications').update({read_at:new Date().toISOString()}).eq('id',b.dataset.read);if(error){b.disabled=false;status.textContent='Nu s-a putut marca notificarea: '+error.message;return}await load()}));
 }
 d.getElementById('vmn-filters').querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;render()}));await load();
}
w.VALMEX_NOTIFICATION_CENTER={mount};
})(window,document);