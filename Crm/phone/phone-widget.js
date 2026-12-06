(function(){
'use strict';
const $=id=>document.getElementById(id);
const state={calls:[],history:[],selected:null,muted:false,expanded:true,seq:0,startedAt:Date.now()};
const MAX=5;
const fmt=s=>{s=Math.max(0,Math.floor(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const phone=()=>String($('phoneNumber').value||'').trim();
function render(){
 const selected=state.calls.find(c=>c.id===state.selected);$('answerBtn').hidden=!(selected&&selected.status==='ringing');$('muteBtn').hidden=!!(selected&&selected.status==='ringing');
 const active=state.calls.filter(c=>c.status==='active'||c.status==='ringing');
 $('statCalls').textContent=state.history.length+active.length;
 $('statActive').textContent=active.length+' / '+MAX;
 $('statMissed').textContent=state.history.filter(c=>c.result==='Nepreluat').length;
 $('activeCount').textContent=active.length+' / '+MAX;
 $('activeCalls').innerHTML=active.length?active.map(c=>'<div class="active-call"><div class="call-avatar">☎</div><div class="active-call-info"><b>'+escapeHtml(c.number)+'</b><small>'+(c.direction==='in'?'Apel primit':'Apel efectuat')+' · '+(c.status==='ringing'?'Sună':'În convorbire')+'</small></div><span class="active-duration">'+fmt((Date.now()-c.answeredAt)/1000)+'</span><button class="mini-hangup" data-end="'+c.id+'" aria-label="Închide apel">×</button></div>').join(''):'<div class="empty-state"><span>☎</span><b>Nu există apeluri active</b><small>Pornește un apel demo sau simulează un apel primit.</small></div>';
 $('historyRows').innerHTML=state.history.length?state.history.slice().reverse().map(c=>'<tr><td><b>'+escapeHtml(c.number)+'</b></td><td class="direction">'+(c.direction==='in'?'Primit':'Efectuat')+'</td><td>'+escapeHtml(c.date)+'</td><td>'+fmt(c.duration)+'</td><td><span class="result '+(c.result==='Nepreluat'?'missed':'ok')+'">'+c.result+'</span></td><td>—</td></tr>').join(''):'<tr><td colspan="6" class="table-empty">Nu există apeluri înregistrate.</td></tr>';
 $('floatIndicator').style.display=active.length?'block':'none';
 $('floatLabel').textContent=active.length?active.length+' apel(uri) active':'Telefonie VALMEX';
 if(state.selected){const c=state.calls.find(x=>x.id===state.selected);if(c){$('modalNumber').textContent=c.number;$('modalCaption').textContent=c.direction==='in'?'Apel primit · Demo':'Apel efectuat · Demo';$('modalState').textContent=c.status==='ringing'?'APEL PRIMIT':'APEL ÎN CURS';$('modalTimer').textContent=fmt((Date.now()-(c.answeredAt||c.createdAt))/1000);}}
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function start(number,direction){
 if(state.calls.filter(c=>c.status==='active'||c.status==='ringing').length>=MAX){$('dialerMessage').textContent='Limita de 5 apeluri simultane a fost atinsă în test.';return;}
 if(!number||number.replace(/\D/g,'').length<6){$('dialerMessage').textContent='Introdu un număr de telefon valid pentru simulare.';return;}
 const c={id:++state.seq,number,direction,status:direction==='in'?'ringing':'active',createdAt:Date.now(),answeredAt:direction==='in'?null:Date.now(),result:'Răspuns',date:new Date().toLocaleString('ro-RO'),duration:0};
 state.calls.push(c);state.selected=c.id;$('callModal').hidden=false;$('phoneFloat').hidden=true;
 $('dialerMessage').textContent='Apel demo pornit. Nu a fost apelat numărul real.';
 if(direction==='in')$('modalState').textContent='APEL PRIMIT';
 render();
}
function finish(id,result){const i=state.calls.findIndex(c=>c.id===id);if(i<0)return;const c=state.calls.splice(i,1)[0];c.duration=c.answeredAt?Math.floor((Date.now()-c.answeredAt)/1000):0;c.result=result||'Finalizat';c.date=new Date().toLocaleString('ro-RO');state.history.push(c);if(state.selected===id){const next=state.calls.find(x=>x.status==='active'||x.status==='ringing');state.selected=next?next.id:null;$('callModal').hidden=!next;$('phoneFloat').hidden=!!next;}render();}
$('keypad').addEventListener('click',e=>{const b=e.target.closest('[data-key]');if(b)$('phoneNumber').value+=b.dataset.key;});
$('clearNumber').addEventListener('click',()=>$('phoneNumber').value='');
$('callBtn').addEventListener('click',()=>start(phone(),'out'));
$('incomingBtn').addEventListener('click',()=>start('+373 69 000 123','in'));
$('activeCalls').addEventListener('click',e=>{const b=e.target.closest('[data-end]');if(b)finish(Number(b.dataset.end),'Finalizat');});
$('answerBtn').addEventListener('click',()=>{const c=state.calls.find(x=>x.id===state.selected);if(c&&c.status==='ringing'){c.status='active';c.answeredAt=Date.now();$('modalState').textContent='APEL ÎN CURS';$('modalCaption').textContent='Apel primit · Demo';render();}});
$('hangupBtn').addEventListener('click',()=>{if(state.selected){const c=state.calls.find(x=>x.id===state.selected);finish(state.selected,c&&c.status==='ringing'?'Nepreluat':'Finalizat');}});
$('modalMinimize').addEventListener('click',()=>{$('callModal').hidden=true;$('phoneFloat').hidden=false;state.expanded=false;});
$('minimizeBtn').addEventListener('click',()=>{$('phoneFloat').hidden=false;window.scrollTo({top:0,behavior:'smooth'});});
$('floatExpand').addEventListener('click',()=>{if(state.selected){$('callModal').hidden=false;$('phoneFloat').hidden=true;}else{window.scrollTo({top:0,behavior:'smooth'});$('phoneNumber').focus();}});
$('expandBtn').addEventListener('click',()=>{$('callModal').hidden=true;$('phoneFloat').hidden=false;});
$('muteBtn').addEventListener('click',()=>{state.muted=!state.muted;$('muteBtn').classList.toggle('active',state.muted);$('muteBtn').innerHTML=(state.muted?'◖':'◗')+'<small>'+(state.muted?'Activ':'Mut')+'</small>';});
$('clearHistory').addEventListener('click',()=>{if(confirm('Ștergi istoricul apelurilor demo?')){state.history=[];render();}});
$('phoneNumber').addEventListener('keydown',e=>{if(e.key==='Enter')start(phone(),'out');});
setInterval(render,1000);render();
})();