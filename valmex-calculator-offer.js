/* VALMEX calculator offer flow – customer details are requested only after calculation. */
(function () {
  'use strict';
  var kind = document.getElementById('facadeCalcBtn') ? 'facade' : (document.getElementById('amkCalcBtn') ? 'amk' : '');
  if (!kind) return;
  var button = document.getElementById(kind === 'facade' ? 'facadeCalcBtn' : 'amkCalcBtn');
  var result = document.getElementById(kind === 'facade' ? 'facadeCalcResult' : 'amkCalcResult');
  var oldOffer = document.querySelector('.calc-card .openLeadModal');
  if (oldOffer) oldOffer.hidden = true;
  var captured = null, lead = null, houseAngle = 0, houseColor = '#d9d4ca', hasDecor = false;
  var panel = document.createElement('section');
  panel.id = 'valmexCalculatorOffer';
  panel.style.cssText = 'display:none;margin-top:20px;padding:20px;border:1px solid #ddd;border-radius:14px;background:#fff;color:#222';
  result.insertAdjacentElement('afterend', panel);
  var visual = document.createElement('section');
  visual.className = 'vmx-house-builder';
  visual.innerHTML = '<div class="vmx-house-head"><div><b>Previzualizează fațada</b><small>Rotește modelul și schimbă finisajul</small></div><span>VIZUALIZARE 3D</span></div><div class="vmx-house-stage"><div class="vmx-house-model"><svg viewBox="0 0 440 330" role="img" aria-label="Model ilustrativ 3D al unei case cu fațadă"><defs><linearGradient id="vmxFront" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4f0e8"/><stop offset="1" stop-color="#d8d0c4"/></linearGradient><linearGradient id="vmxSide" x1="0" x2="1"><stop stop-color="#b9b0a4"/><stop offset="1" stop-color="#92897f"/></linearGradient><linearGradient id="vmxRoof" x1="0" x2="1"><stop stop-color="#555b65"/><stop offset="1" stop-color="#252b34"/></linearGradient></defs><ellipse cx="220" cy="292" rx="160" ry="18" fill="#18202b" opacity=".12"/><g class="vmx-house-shape"><polygon points="100,130 265,130 265,278 100,278" fill="url(#vmxFront)" stroke="#8e887f" stroke-width="2"/><polygon points="265,130 360,91 360,239 265,278" fill="url(#vmxSide)" stroke="#777168" stroke-width="2"/><polygon points="78,132 180,48 285,132 265,146 180,82 100,146" fill="url(#vmxRoof)" stroke="#202630" stroke-width="2"/><polygon points="180,48 275,83 383,107 285,132" fill="#424955" stroke="#202630" stroke-width="2"/><path d="M180 48 180 82M285 132 383 107" stroke="#818995" stroke-width="2"/><rect x="122" y="165" width="42" height="52" rx="2" fill="#8eabb7" stroke="#f7f5ef" stroke-width="5"/><path d="M143 165v52M122 191h42" stroke="#e9eef0" stroke-width="3"/><rect x="194" y="165" width="42" height="52" rx="2" fill="#8eabb7" stroke="#f7f5ef" stroke-width="5"/><path d="M215 165v52M194 191h42" stroke="#e9eef0" stroke-width="3"/><rect x="155" y="225" width="48" height="53" rx="2" fill="#6e5949" stroke="#f7f5ef" stroke-width="4"/><circle cx="192" cy="252" r="2.5" fill="#e9d8a8"/><rect x="294" y="161" width="37" height="48" fill="#7896a3" stroke="#e7e3dc" stroke-width="4"/><path d="M312 161v48M294 185h37" stroke="#e7e3dc" stroke-width="2"/><path class="vmx-decor" style="display:none" d="M100 151h165M100 222h165M100 278h165M265 151l95-39M265 222l95-39M265 278l95-39" fill="none" stroke="#fff" stroke-width="5" opacity=".9"/><path d="M100 130 180 82 265 130" fill="none" stroke="#fff" stroke-width="3" opacity=".55"/></g></svg></div></div><div class="vmx-house-controls"><label>Unghi de vizualizare<input id="vmxHouseAngle" type="range" min="-18" max="18" value="0"></label><label class="vmx-decor-check"><input id="vmxHasDecor" type="checkbox"> Include elemente decorative</label><div class="vmx-swatches" aria-label="Alege nuanța fațadei"><button type="button" data-color="#d9d4ca" style="--sw:#d9d4ca" aria-label="Bej deschis" class="active"></button><button type="button" data-color="#c5c8c5" style="--sw:#c5c8c5" aria-label="Gri deschis"></button><button type="button" data-color="#d2b99b" style="--sw:#d2b99b" aria-label="Nisipiu"></button><button type="button" data-color="#aeb9ad" style="--sw:#aeb9ad" aria-label="Verde gri"></button><button type="button" data-color="#b9a9a0" style="--sw:#b9a9a0" aria-label="Taupe"></button></div></div><p class="vmx-house-note">Model ilustrativ pentru alegerea aspectului. Nu reprezintă proiectul exact al locuinței.</p>';
  var calcCard = button.closest('.calc-card');
  if (calcCard) calcCard.insertBefore(visual, calcCard.querySelector('.calc-grid'));
  var visualStyle = document.createElement('style');
  visualStyle.textContent = '.vmx-house-builder{margin:12px 0 16px;padding:12px 16px;border:1px solid #e5e7eb;border-radius:12px;background:#f7f8fa;color:#172033}.vmx-house-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.vmx-house-head b{display:block;font-size:15px}.vmx-house-head small,.vmx-house-note{display:block;color:#687386;font-size:11px;margin-top:2px}.vmx-house-head>span{font-size:9px;letter-spacing:.7px;color:#e30613;font-weight:800}.vmx-house-stage{height:150px;display:flex;align-items:center;justify-content:center;overflow:hidden;perspective:900px}.vmx-house-model{width:min(100%,270px);transform:rotateY(0deg);transition:transform .25s ease;transform-style:preserve-3d}.vmx-house-model svg{display:block;width:100%;height:auto;max-height:150px}.vmx-house-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.vmx-house-controls>label:first-child{display:flex;align-items:center;gap:8px;flex:1;min-width:160px;font-size:11px}.vmx-house-controls input[type=range]{width:100px;accent-color:#e30613}.vmx-decor-check{display:flex;align-items:center;gap:6px;font-size:11px}.vmx-decor-check input{accent-color:#e30613}.vmx-swatches{display:flex;gap:6px}.vmx-swatches button{width:21px;height:21px;border-radius:50%;border:2px solid #fff;background:var(--sw);box-shadow:0 0 0 1px #cbd0d8;cursor:pointer}.vmx-swatches button.active{box-shadow:0 0 0 2px #e30613}.vmx-house-note{margin-bottom:0;font-size:10px}@media(max-width:600px){.vmx-house-builder{padding:10px}.vmx-house-stage{height:125px}.vmx-house-model svg{max-height:125px}.vmx-house-controls{gap:9px}.vmx-house-controls>label:first-child{width:100%}}';
  document.head.appendChild(visualStyle);
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function money(v) { return Math.round(v).toLocaleString('ro-RO') + ' lei'; }
  function priceRange() {
    var key = kind === 'facade' ? 'facade' : 'amk';
    var cfg = window.VALMEX_CMS && window.VALMEX_CMS.priceRanges && window.VALMEX_CMS.priceRanges[key];
    var min = Number(cfg && cfg.min), max = Number(cfg && cfg.max);
    if (!(min > 0)) min = kind === 'facade' ? 850 : 1400;
    if (!(max >= min)) max = kind === 'facade' ? 1250 : 1600;
    return {min:min,max:max};
  }
  function setHouseAngle(v) { houseAngle=Number(v)||0;var m=visual.querySelector('.vmx-house-model');if(m)m.style.transform='rotateY('+houseAngle+'deg)'; }
  visual.querySelector('#vmxHouseAngle').addEventListener('input',function(){setHouseAngle(this.value)});
  visual.querySelector('#vmxHasDecor').addEventListener('change',function(){hasDecor=this.checked;visual.querySelector('.vmx-decor').style.display=hasDecor?'':'none'});
  visual.querySelectorAll('[data-color]').forEach(function(b){b.addEventListener('click',function(){houseColor=this.dataset.color;visual.querySelectorAll('[data-color]').forEach(x=>x.classList.toggle('active',x===this));visual.querySelector('.vmx-house-shape > polygon:first-child').setAttribute('fill',houseColor)})});
  function snapshot() {
    var area = Number(document.getElementById(kind === 'facade' ? 'facadeArea' : 'amkArea').value);
    if (!(area > 0)) return null;
    var range=priceRange();
    if (kind === 'facade') {
      var type = document.getElementById('facadeType').value;
      var windows = Number(document.getElementById('facadeWindows').value) || 0;
      var net = Math.max(0, area - windows * 1.5);
      return { service:'Fațadă decorativă', area:area, netArea:net, type:type, windows:windows,
        decorativeElements:hasDecor, adhesive:Math.ceil(net*5), mesh:Math.ceil(net*1.1), primer:Math.ceil(net*.3),
        priceMin:range.min, priceMax:range.max, totalMin:Math.ceil(net*range.min), totalMax:Math.ceil(net*range.max), color:houseColor };
    }
    var model = document.getElementById('amkModel').value;
    return { service:'Fațadă AMK', area:area, model:model, decorativeElements:hasDecor, panels:Math.ceil(area/.36),
      adhesive:Math.ceil(area*4), screws:Math.ceil(area*12), priceMin:range.min, priceMax:range.max,
      totalMin:Math.ceil(area*range.min), totalMax:Math.ceil(area*range.max), color:houseColor };
  }
  function summaryRows(d) {
    var decorative=d.decorativeElements?'Da':'Nu';
    return kind === 'facade' ? [
      ['Serviciu','Fațadă decorativă'],['Finisaj',d.type],['Suprafață introdusă',d.area+' m²'],['Suprafață netă estimată',d.netArea.toFixed(1)+' m²'],
      ['Elemente decorative',decorative],['Adeziv',d.adhesive+' kg'],['Plasă de armare',d.mesh+' m²'],['Grund',d.primer+' L'],
      ['Preț estimativ',d.priceMin+'–'+d.priceMax+' lei/m²'],['Cost estimativ total',money(d.totalMin)+' – '+money(d.totalMax)]
    ] : [
      ['Serviciu','Fațadă AMK'],['Model',d.model],['Suprafață',d.area+' m²'],['Elemente decorative',decorative],
      ['Panouri AMK',d.panels+' buc.'],['Adeziv',d.adhesive+' kg'],['Dibluri',d.screws+' buc.'],
      ['Preț estimativ',d.priceMin+'–'+d.priceMax+' lei/m²'],['Cost estimativ total',money(d.totalMin)+' – '+money(d.totalMax)]
    ];
  }
  function render() {
    captured = snapshot();
    if (!captured) return;
    var rows = summaryRows(captured);
    result.insertAdjacentHTML('beforeend','<p class="valmex-estimate-note" style="margin-top:12px;color:#555">Estimarea cantităților și intervalul de preț sunt orientative. Prețul final se confirmă după evaluarea proiectului.</p>');
    panel.style.display = 'block';
    panel.innerHTML = '<h3 style="margin:0 0 8px">Primește oferta pentru proiectul tău</h3><p>Calculul este gata. Introdu datele de contact pentru a înregistra solicitarea și a pregăti oferta PDF.</p><form id="valmexCalcLead" autocomplete="on"><label style="display:block;margin:10px 0 4px">Nume și prenume *</label><input name="name" required autocomplete="name" style="width:100%;padding:12px;border:1px solid #ccc;border-radius:8px"><label style="display:block;margin:10px 0 4px">Telefon *</label><input name="phone" type="tel" required autocomplete="tel" placeholder="06X XXX XXX" style="width:100%;padding:12px;border:1px solid #ccc;border-radius:8px"><label style="display:block;margin:10px 0 4px">Localitate *</label><input name="locality" required style="width:100%;padding:12px;border:1px solid #ccc;border-radius:8px"><button type="submit" style="margin-top:14px;padding:13px 20px;background:#e30613;color:#fff;border:0;border-radius:8px;font-weight:700">Înregistrează și pregătește oferta</button><p id="valmexCalcLeadStatus" role="status" style="margin-top:10px"></p></form><button id="valmexCalcPdf" type="button" hidden style="margin-top:12px;padding:13px 20px;background:#222;color:#fff;border:0;border-radius:8px;font-weight:700">Descarcă oferta PDF</button><p id="valmexCalcAfter" hidden style="margin-top:10px">Solicitarea a fost înregistrată. Un consultant VALMEX va reveni pentru discutarea ofertei.</p>';
    document.getElementById('valmexCalcLead').addEventListener('submit', submitLead);
    document.getElementById('valmexCalcPdf').addEventListener('click', downloadPDF);
  }
  function submitLead(e) {
    e.preventDefault();
    var form = e.currentTarget, fd = new FormData(form);
    lead = { name:fd.get('name').trim(), phone:fd.get('phone').trim(), locality:fd.get('locality').trim() };
    var status = document.getElementById('valmexCalcLeadStatus'), submit = form.querySelector('button[type=submit]');
    submit.disabled = true; submit.textContent = 'Se înregistrează...';
    if (!window.VALMEX_LEAD_TRACKER) { status.textContent='Serviciul de înregistrare nu este disponibil. Reîncearcă.'; submit.disabled=false; return; }
    window.VALMEX_LEAD_TRACKER.submit({
      source: kind === 'facade' ? 'facade_calculator' : 'amk_calculator',
      name:lead.name, phone:lead.phone, locality:lead.locality, service:'VALMEX | Calculator '+captured.service,
      details:{ calculator:kind, work_type:captured.service, area_m2:captured.area, net_area_m2:captured.netArea||captured.area, total_mdl:captured.total, price_per_m2_mdl:captured.total&&captured.netArea?Math.round(captured.total/captured.netArea):null, input:captured, estimate:summaryRows(captured) }
    }, 'valmexCalcLeadStatus').then(function(ok) {
      if (!ok) { submit.disabled=false; submit.textContent='Reîncearcă înregistrarea'; return; }
      form.hidden=true;
      document.getElementById('valmexCalcPdf').hidden=false;
      document.getElementById('valmexCalcAfter').hidden=false;
    });
  }
  function downloadPDF() {
    if (!lead || !captured) return;
    var w = window.open('', '_blank');
    if (!w) { alert('Permite deschiderea ferestrelor pentru a genera oferta PDF.'); return; }
    var rows = [['Client',lead.name],['Telefon',lead.phone],['Localitate',lead.locality]].concat(summaryRows(captured));
    w.document.write('<!doctype html><html lang="ro"><meta charset="utf-8"><title>Ofertă VALMEX</title><style>body{font:15px Arial;color:#222;padding:36px;max-width:780px;margin:auto}h1{color:#e30613}table{width:100%;border-collapse:collapse;margin:24px 0}td{padding:12px;border-bottom:1px solid #ddd}td:first-child{font-weight:bold;width:42%}.note{margin-top:28px;color:#555;font-size:13px}</style><h2>VALMEX</h2><h1>Ofertă estimativă – '+esc(captured.service)+'</h1><table>'+rows.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>';}).join('')+'</table><p class="note">Cantitățile și valorile sunt estimative, calculate pe baza datelor introduse. Oferta finală și prețul lucrării se confirmă după evaluarea proiectului. VALMEX.md · +373 780 26212 · Valmex.md@gmail.com</p><script>window.onload=function(){window.print();};<\/script></html>');
    w.document.close();
  }
  button.addEventListener('click', function () { setTimeout(render, 0); });
})();