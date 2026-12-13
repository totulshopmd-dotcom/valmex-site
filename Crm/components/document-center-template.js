/* VALMEX document-generation workflow template — inline component markup. */
(function(w){
 'use strict';
 w.VALMEX_DOCUMENT_CENTER_TEMPLATE = `<style>
:host{--red:#e30613;--ink:#171717;--muted:#747474;--line:#e7e8eb;--bg:#f4f5f7}.workflow-hidden{display:none!important}.hub-choice{cursor:pointer;text-align:left;color:#222;font:inherit}.hub-choice strong{font-size:14px}.hub-choice span{font-size:12px;line-height:1.4}.hub-choice:hover{border-color:#e30613;box-shadow:0 4px 16px #e3061318}
#hubPickerList .pickrow{display:flex!important;align-items:center;justify-content:space-between;gap:14px;padding:13px 14px;margin:7px 0;border:1px solid #e7e8eb;border-radius:10px;white-space:normal;min-width:0}#hubPickerList .pickrow>span:first-child{display:block;flex:1;min-width:0;white-space:normal}#hubPickerList .pickrow strong{display:block;font-size:14px;line-height:1.35;overflow-wrap:anywhere}#hubPickerList .pickrow small{display:block;margin-top:5px;color:#747474;font-size:12px;line-height:1.5;white-space:normal;overflow-wrap:anywhere}#hubPickerList .pickrow .pill{display:inline-flex;align-items:center;flex:0 0 auto;white-space:nowrap;padding:6px 9px}.hub-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.top{min-width:0;gap:12px}.brand{min-width:0;white-space:nowrap}.top a{white-space:nowrap;flex:0 0 auto}*{box-sizing:border-box}:host{margin:0;background:var(--bg);color:#202124;font:14px Arial,sans-serif}button,input,select,textarea{font:inherit}
.top{height:62px;background:#171717;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 22px}.brand{font-size:22px;font-weight:900}.brand span{color:var(--red)}.top a{color:#fff;text-decoration:none}
.wrap{max-width:1320px;margin:auto;padding:24px 18px}.head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:18px}.eyebrow{color:var(--red);font-size:10px;font-weight:800;letter-spacing:1.6px}.head h1{font-size:26px;margin:5px 0}.muted{color:var(--muted)}
.btn{border:1px solid var(--line);border-radius:9px;padding:10px 14px;background:#fff;font-weight:700;color:#242424;cursor:pointer}.btn.primary{background:var(--red);border-color:var(--red);color:#fff}.btn:disabled{opacity:.5;cursor:not-allowed}
.panel,.stat{background:#fff;border:1px solid var(--line);border-radius:13px;padding:16px}.stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:11px;margin-bottom:15px}.stat small{color:var(--muted)}.stat strong{display:block;font-size:23px;margin-top:5px}
.filters{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:15px}.field{min-width:0}.field label{display:block;font-size:12px;font-weight:700;margin-bottom:6px}.field input,.field select,.field textarea{width:100%;min-height:42px;border:1px solid #dfe2e6;border-radius:9px;padding:10px 11px;background:#fff;color:#202124}.field textarea{min-height:82px;resize:vertical}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}.tab{border:1px solid var(--line);border-radius:9px;background:#fff;padding:10px 13px;font-weight:700;cursor:pointer}.tab.active{background:#171717;color:#fff;border-color:#171717}.view{display:none}.view.active{display:block}
.toolbar{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.toolbar input{flex:1;min-width:180px}
.tablewrap{overflow:auto;border:1px solid var(--line);border-radius:11px;background:#fff}table{width:100%;border-collapse:collapse;min-width:760px}th,td{text-align:left;padding:11px;border-bottom:1px solid #eee;font-size:12px}th{color:#777;background:#fafafa;font-size:10px;text-transform:uppercase;letter-spacing:.4px}tr:last-child td{border-bottom:0}.empty{padding:28px;text-align:center;color:#777}
.formgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.full{grid-column:1/-1}.notice{padding:12px 14px;background:#fff8e8;border:1px solid #f1dfb7;color:#77551b;border-radius:9px;font-size:12px;line-height:1.5;margin-bottom:13px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px}.actioncard{background:#fff;border:1px solid var(--line);border-radius:12px;padding:15px;display:flex;flex-direction:column;gap:8px}.actioncard h3{margin:0;font-size:14px}.actioncard p{font-size:12px;color:#777;line-height:1.5;margin:0;flex:1}
.summary{display:flex;gap:18px;flex-wrap:wrap;padding:12px;background:#f7f7f8;border-radius:9px;margin:12px 0}.summary b{font-size:15px}
#feedback{position:fixed;bottom:15px;left:50%;transform:translateX(-50%);z-index:100;background:#171717;color:#fff;padding:11px 16px;border-radius:10px;box-shadow:0 5px 25px #0003;display:none;max-width:calc(100% - 24px)}
.modal{display:none;position:fixed;inset:0;background:#10131ab8;z-index:50;padding:18px;align-items:center;justify-content:center}.modal.show{display:flex}.dialog{width:min(850px,100%);max-height:92vh;overflow:auto;background:#fff;border-radius:15px}.dialoghead{position:sticky;top:0;background:#fff;border-bottom:1px solid var(--line);padding:15px 18px;display:flex;justify-content:space-between;align-items:center;z-index:2}.dialogbody{padding:18px}.close{width:36px;height:36px;border:1px solid var(--line);border-radius:9px;background:#fff;font-size:21px}
@media(max-width:760px){.hub-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px}.hub-grid .actioncard{min-width:0;padding:13px 11px;gap:7px}.hub-grid .hub-choice strong{font-size:14px;line-height:1.3;overflow-wrap:anywhere}.hub-grid .hub-choice span{font-size:12px;line-height:1.45;overflow-wrap:anywhere}.top{height:auto;min-height:58px;padding:10px 12px;gap:8px}.brand{font-size:18px}.brand small{display:none}.top a{font-size:12px}.wrap{padding:17px 11px}.head{flex-direction:column}.stats{grid-template-columns:1fr 1fr}.filters,.formgrid{grid-template-columns:1fr}.full{grid-column:auto}.cards{grid-template-columns:1fr}.modal{padding:0}.dialog{height:100%;max-height:100vh;border-radius:0}.dialogbody{padding:14px}.top{padding:0 13px}.head h1{font-size:23px}}

/* VALMEX Document Center refresh */
.page-head{align-items:center;margin:6px 0 18px}.page-head h1{font-size:28px}.page-head p{margin:5px 0 0;font-size:13px}.page-actions,.context-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.context-panel{margin-bottom:14px}.context-panel .filters{margin:0}.context-bottom{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px}.context-bottom .summary{margin:0;padding:8px 0;background:transparent;gap:12px}.context-actions .btn{font-size:12px;padding:9px 11px}.doc-type-dialog{width:min(900px,100%)}.doc-type-body{display:grid;gap:17px}.doc-type-group{border:1px solid var(--line);border-radius:12px;padding:13px;background:#fff}.doc-type-group-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:10px}.doc-type-group-head strong{font-size:13px}.doc-type-group-head span{font-size:11px;color:var(--muted);text-align:right}.doc-type-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.doc-type-grid .actioncard{min-width:0;min-height:110px}.doc-type-grid .hub-choice strong{font-size:14px;line-height:1.35}.doc-type-grid .hub-choice span{font-size:12px;line-height:1.45}.doc-filter-grid{display:grid;grid-template-columns:minmax(220px,2fr) repeat(3,minmax(130px,1fr)) auto;gap:10px;align-items:end;margin:8px 0 16px}.doc-filter-grid .field label{font-size:11px}.doc-filter-grid .field input,.doc-filter-grid .field select{min-height:40px}.filter-reset-field .btn{min-height:40px;white-space:nowrap}.doc-category-tabs{display:flex;gap:7px;overflow-x:auto;padding:0 0 10px;margin-bottom:10px;border-bottom:1px solid var(--line);scrollbar-width:thin}.doc-filter{flex:0 0 auto;border:1px solid var(--line);border-radius:20px;background:#fff;color:#444;padding:8px 13px;font-size:12px;font-weight:700;cursor:pointer}.doc-filter.active{background:#171717;border-color:#171717;color:#fff}.list-caption{display:flex;justify-content:space-between;align-items:center;margin:0 0 10px;font-size:12px}.list-caption strong{font-size:14px}.desktop-doc-table table{min-width:800px}.doc-actions{display:flex;align-items:center;gap:6px}.doc-actions .btn{padding:7px 10px;font-size:11px;white-space:nowrap}.doc-more{position:relative}.doc-more summary{list-style:none;cursor:pointer;width:34px;height:32px;border:1px solid var(--line);border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:900;letter-spacing:1px;background:#fff}.doc-more summary::-webkit-details-marker{display:none}.doc-more[open] .doc-menu{display:grid}.doc-menu{display:none;position:absolute;right:0;top:36px;z-index:10;min-width:150px;padding:6px;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 28px #0002}.doc-menu button{border:0;background:#fff;padding:9px 10px;text-align:left;border-radius:6px;cursor:pointer;font-size:12px}.doc-menu button:hover{background:#f4f5f7}.status-pill{display:inline-flex;padding:5px 8px;border-radius:20px;background:#f1f2f4;color:#444;font-size:11px;font-weight:700;white-space:nowrap}.doc-card-list{display:none}.doc-preview-dialog{width:min(1050px,100%);height:min(92vh,900px);display:flex;flex-direction:column}.doc-preview-body{display:flex;flex:1;min-height:0;flex-direction:column}.doc-preview-body iframe{width:100%;flex:1;min-height:350px;border:1px solid var(--line);border-radius:9px;background:#f4f5f7}.doc-preview-actions{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:12px}.doc-preview-actions>div{display:flex;gap:8px}.doc-preview-actions .btn{min-width:100px}
@media(max-width:1000px){.doc-filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.doc-filter-grid .search-field{grid-column:1/-1}.filter-reset-field{grid-column:1/-1}.filter-reset-field .btn{width:100%}}
@media(min-width:761px) and (max-width:920px){.doc-filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.doc-filter-grid .search-field{grid-column:1/-1}.filter-reset-field{grid-column:1/-1}.filter-reset-field .btn{width:100%}.desktop-doc-table{display:none}.doc-card-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.page-head{align-items:flex-start;flex-direction:column}.page-actions{width:100%}.doc-card-actions{flex-wrap:wrap}}
@media(max-width:760px){.page-head{align-items:flex-start;gap:12px}.page-head h1{font-size:23px}.page-actions{width:100%;display:grid;grid-template-columns:1.2fr 1fr}.page-actions .btn{padding:10px 8px;font-size:12px;min-height:42px}.context-bottom{align-items:stretch;flex-direction:column}.context-bottom .summary{font-size:12px;line-height:1.5}.context-actions{display:grid;grid-template-columns:1fr 1fr}.context-actions .btn{min-height:40px;text-align:center;display:flex;align-items:center;justify-content:center}.doc-type-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.doc-type-grid .actioncard{min-height:92px;padding:12px}.doc-type-group-head{align-items:flex-start;flex-direction:column;gap:4px}.doc-type-group-head span{text-align:left}.doc-filter-grid{grid-template-columns:1fr 1fr;gap:8px}.doc-filter-grid .search-field{grid-column:1/-1}.doc-filter-grid .field input,.doc-filter-grid .field select{font-size:13px}.filter-reset-field{grid-column:1/-1}.desktop-doc-table{display:none}.doc-card-list{display:grid;gap:9px}.doc-card{border:1px solid var(--line);border-radius:11px;padding:12px;background:#fff;min-width:0}.doc-card-head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.doc-card-title{font-size:13px;line-height:1.4;overflow-wrap:anywhere}.doc-card-sub{font-size:11px;color:#747474;margin-top:4px;overflow-wrap:anywhere}.doc-card-meta{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:11px 0;font-size:11px}.doc-card-meta span{min-width:0;overflow-wrap:anywhere}.doc-card-actions{display:flex;gap:7px;align-items:center}.doc-card-actions>.btn{flex:1}.doc-card .doc-more{flex:0 0 auto}.doc-preview-dialog{height:100%;max-height:100%;border-radius:0}.doc-preview-body{padding:10px}.doc-preview-body iframe{min-height:0}.doc-preview-actions{align-items:stretch;flex-direction:column}.doc-preview-actions>div{display:grid;grid-template-columns:1fr 1fr}.doc-preview-actions .btn{width:100%}.modal{padding:0}.dialog{height:100%;max-height:100vh;border-radius:0}.dialogbody{padding:14px}.top{padding-top:max(24px,env(safe-area-inset-top));min-height:84px;height:auto}.main-tabs{overflow-x:auto;flex-wrap:nowrap}.main-tabs .tab{flex:0 0 auto;padding:9px 11px;font-size:12px}}

.note-row{border:1px solid var(--line);border-radius:10px;padding:11px;background:#fff;display:grid;grid-template-columns:82px minmax(0,1.5fr) minmax(0,1fr) 95px 125px 34px;gap:8px;align-items:end}.note-row .field label{font-size:10px}.note-row input,.note-row select{width:100%;min-width:0;min-height:38px;border:1px solid #dfe2e6;border-radius:8px;padding:8px;background:#fff}.note-row .note-description{grid-column:2/6}.note-row .note-remove{height:36px;width:34px;border:1px solid #e4e4e4;background:#fff;border-radius:8px;color:#b00000;font-weight:800}.note-row .note-line-total{grid-column:2/6;text-align:right;font-size:12px;font-weight:700;color:#333}.note-row .note-sign{font-weight:800}@media(max-width:760px){.note-row{grid-template-columns:72px 1fr 1fr;gap:7px}.note-row .note-title{grid-column:2/4}.note-row .note-description{grid-column:1/4}.note-row .note-line-total{grid-column:1/3}.note-row .note-remove{grid-column:3;grid-row:4;justify-self:end}}

/* Context launch: show only the document-type selector when opened from an offer. */
/* Focused document workflow: no registry/dashboard, only type, project and generation forms. */
:host(.document-generation-mode) main.wrap{width:100%;max-width:940px;min-height:0!important;margin:0 auto;padding:16px;display:block;background:#f4f5f7}
:host(.document-generation-mode) main.wrap>.page-head{display:none!important}
:host(.document-generation-mode) #documentWorkspace{display:block!important}
:host(.document-generation-mode) #documentWorkspace>.context-panel,
:host(.document-generation-mode) #documentWorkspace>.stats,
:host(.document-generation-mode) #documentWorkspace>.main-tabs,
:host(.document-generation-mode) #documentWorkspace>#view-documents,
:host(.document-generation-mode) #documentWorkspace>#view-payments{display:none!important}
:host(.document-generation-mode) #documentWorkspace>.view.active{display:block!important}
:host(.document-generation-mode) #documentWorkspace>#view-generate .notice,
:host(.document-generation-mode) #documentWorkspace>#view-generate .cards{display:none!important}
:host(.document-generation-mode) #documentWorkspace>#view-generate .panel{margin:0!important}
:host(.document-generation-mode) #documentHubStart{position:fixed;inset:0;padding:16px;background:#11182770;z-index:200;display:none;align-items:center;justify-content:center}
:host(.document-generation-mode) #documentHubStart.show{display:flex!important}
:host(.document-generation-mode) #documentHubStart .doc-type-dialog{width:min(900px,100%);max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 18px 55px rgba(0,0,0,.18)}
:host(.document-generation-mode) #hubPicker{z-index:210}
:host(.document-generation-mode) #hubPicker .dialog{width:min(660px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto}
:host(.document-generation-mode) .document-flow-result{display:flex;align-items:flex-start;gap:15px;margin:18px 0 6px;padding:20px;background:#fff;border:1px solid #d8eadf;border-left:5px solid #16834a;border-radius:14px;box-shadow:0 8px 24px #15251a0d}
:host(.document-generation-mode) .document-flow-result[hidden]{display:none!important}
:host(.document-generation-mode) .flow-result-icon{width:42px;height:42px;flex:none;border-radius:50%;display:grid;place-items:center;background:#e8f5ed;color:#16834a;font-size:24px;font-weight:900}
:host(.document-generation-mode) .flow-result-content{flex:1;min-width:0}
:host(.document-generation-mode) .flow-result-content h2{margin:0 0 5px;font-size:19px;color:#202124}
:host(.document-generation-mode) .flow-result-content p{margin:0 0 12px;color:#667085;line-height:1.5}
:host(.document-generation-mode) .flow-result-meta{display:grid;gap:5px;font-size:13px;color:#344054}
:host(.document-generation-mode) .flow-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:15px}
:host(.document-generation-mode) .flow-result-actions button{border:1px solid #dfe3e8;border-radius:9px;background:#fff;padding:9px 13px;font-weight:700}
:host(.document-generation-mode) .flow-result-actions #flowResultOpen{background:#171717;border-color:#171717;color:#fff}
@media(max-width:760px){
 :host(.document-generation-mode) main.wrap{padding:12px}
 :host(.document-generation-mode) #documentHubStart{padding:0}
 :host(.document-generation-mode) #documentHubStart .doc-type-dialog{width:100%;height:100%;max-height:100vh;border-radius:0;overflow:auto}
 :host(.document-generation-mode) #hubPicker .dialog{width:100%;max-height:100vh;border-radius:0}
 :host(.document-generation-mode) .document-flow-result{padding:15px;gap:10px}
 :host(.document-generation-mode) .flow-result-actions{width:100%}
}
</style><main class="wrap">
 <div class="head page-head">
  <div><div class="eyebrow">VALMEX BUSINESS SYSTEM</div><h1>Documente</h1><p class="muted">Documente, oferte, contracte și înregistrări asociate clienților și proiectelor.</p></div>
  <div class="page-actions">
   <button class="btn primary" id="changeDocumentType" type="button">＋ Creează document</button>
   <button class="btn" id="scanDocumentButton" type="button">Scanează document</button>
   
  </div>
 </div>
 <div id="documentHubStart" class="modal" role="dialog" aria-modal="true" aria-labelledby="documentTypeTitle">
  <section class="dialog doc-type-dialog">
   <div class="dialoghead"><div><strong id="documentTypeTitle">Documente proiect</strong><div class="muted" style="font-size:12px;margin-top:4px">Selectează operațiunea. Documentele emise de bancă sau instituții se atașează, nu se generează aici.</div></div><button class="close" id="closeDocTypePicker" type="button" aria-label="Închide">×</button></div>
   <div class="dialogbody doc-type-body">
    <div class="doc-type-group">
     <div class="doc-type-group-head"><strong>01 · Contractare și ofertare</strong><span>Oferta comercială se generează din modulul Oferte.</span></div>
     <div class="doc-type-grid">
      <button class="actioncard hub-choice" data-operation="contract" type="button"><strong>Contract de antrepriză</strong><span class="muted">Din oferta acceptată și graficul de achitare.</span></button>
      <button class="actioncard hub-choice" data-operation="deviz" type="button"><strong>Deviz de lucrări</strong><span class="muted">Pozițiile și prețurile din oferta acceptată.</span></button>
      <button class="actioncard hub-choice" data-operation="nota_recalculare" type="button"><strong>Recalculare ofertă</strong><span class="muted">Modifică pozițiile și păstrează istoricul recalculărilor.</span></button>
      <button class="actioncard hub-choice" data-operation="upload_signed" type="button"><strong>Încarcă contract semnat</strong><span class="muted">Atașează copia semnată la contractul existent.</span></button>
     </div>
    </div>
    <div class="doc-type-group">
     <div class="doc-type-group-head"><strong>02 · Încasarea avansului</strong><span>Document emis de VALMEX.</span></div>
     <div class="doc-type-grid">
      <button class="actioncard hub-choice" data-operation="avans" type="button"><strong>Confirmare de avans</strong><span class="muted">Două exemplare A4; suma se completează manual.</span></button>
     </div>
    </div>
    <div class="doc-type-group">
     <div class="doc-type-group-head"><strong>03 · Execuție și recepție</strong><span>Acte întocmite de VALMEX pe parcursul lucrărilor.</span></div>
     <div class="doc-type-grid">
      <button class="actioncard hub-choice" data-operation="act_predare_primire" type="button"><strong>Act de predare-primire</strong><span class="muted">Cantitățile efectiv predate și observațiile.</span></button>
     </div>
    </div>
    <div class="doc-type-group">
     <div class="doc-type-group-head"><strong>04 · Garanție</strong><span>Se emite după recepția lucrării, conform condițiilor aplicabile.</span></div>
     <div class="doc-type-grid">
      <button class="actioncard hub-choice" data-operation="garantie" type="button"><strong>Certificat de garanție</strong><span class="muted">Certificat VALMEX pentru lucrări eligibile și recepționate.</span></button>
     </div>
    </div>
    <div class="doc-type-group">
     <div class="doc-type-group-head"><strong>05 · Documente externe</strong><span>Nu se generează în CRM. Se încarcă pentru evidența electronică.</span></div>
     <div class="doc-type-grid">
      <button class="actioncard hub-choice" data-operation="invoice" type="button"><strong>Atașează document extern</strong><span class="muted">Factură fiscală, extras bancar, ordin de plată, autorizații sau alte acte emise de terți.</span></button>
     </div>
    </div>
   </div>
  </section>
 </div>

 <div id="warrantyEditorModal" class="modal" role="dialog" aria-modal="true" aria-labelledby="warrantyEditorTitle">
  <section class="dialog" style="width:min(1040px,100%)">
   <div class="dialoghead"><div><strong id="warrantyEditorTitle">Certificat de garanție VALMEX</strong><div class="muted" id="warrantyContextLabel" style="font-size:12px;margin-top:4px"></div></div><button class="close" id="closeWarrantyEditor" type="button" aria-label="Închide">×</button></div>
   <div class="dialogbody">
    <div class="notice">Emiterea este permisă administratorului numai pentru un proiect finalizat și recepționat. Certificatul se generează în două pagini A4: română și rusă. Garanția VALMEX pentru execuție este de 5 ani; garanțiile materialelor rămân separate.</div>
    <form id="warrantyEditorForm">
     <div class="formgrid">
      <div class="field"><label>Client</label><input id="warrantyClient" readonly></div><div class="field"><label>Proiect</label><input id="warrantyProject" readonly></div>
      <div class="field"><label>Categoria lucrării *</label><select id="warrantyCategory" required><option value="">Selectează</option><option value="acoperis">Acoperiș</option><option value="fatada_decorativa">Fațadă decorativă</option><option value="fatada_amk">Fațadă AMK</option><option value="pavaj">Pavaj</option><option value="gard">Gard</option><option value="poarta">Poartă</option><option value="renovare">Renovare exterioară</option><option value="alta">Altă lucrare</option></select></div>
      <div class="field"><label>Contract asociat</label><select id="warrantyContract"><option value="">Fără contract asociat</option></select></div>
      <div class="field"><label>Data recepției *</label><input id="warrantyAcceptanceDate" type="date" required></div>
      <div class="field"><label>Expirarea garanției</label><input id="warrantyEndDate" readonly></div>
      <div class="field full"><label>Document de predare / recepție *</label><select id="warrantyAcceptanceDocument" required><option value="">Selectează documentul din dosarul proiectului</option></select></div>
     </div>
     <div class="formgrid" style="margin-top:14px">
      <div class="field"><label>Condițiile garanției – RO *</label><textarea id="warrantyTerms" required maxlength="2400"></textarea></div>
      <div class="field"><label>Условия гарантии – RU *</label><textarea id="warrantyTermsRu" required maxlength="2400"></textarea></div>
      <div class="field"><label>Lucrări acoperite – RO *</label><textarea id="warrantyCoverage" required maxlength="1800"></textarea></div>
      <div class="field"><label>Работы, покрываемые гарантией – RU *</label><textarea id="warrantyCoverageRu" required maxlength="1800"></textarea></div>
      <div class="field"><label>Excluderi – RO *</label><textarea id="warrantyExclusions" required maxlength="1800"></textarea></div>
      <div class="field"><label>Исключения – RU *</label><textarea id="warrantyExclusionsRu" required maxlength="1800"></textarea></div>
      <div class="field"><label>Materiale montate – RO</label><textarea id="warrantyMaterials" maxlength="1200"></textarea></div>
      <div class="field"><label>Установленные материалы – RU</label><textarea id="warrantyMaterialsRu" maxlength="1200"></textarea></div>
      <div class="field"><label>Garanția producătorului – RO</label><textarea id="warrantyManufacturer" maxlength="1200"></textarea></div>
      <div class="field"><label>Гарантия производителя – RU</label><textarea id="warrantyManufacturerRu" maxlength="1200"></textarea></div>
      <div class="field full"><label>Referința documentului producătorului</label><input id="warrantyManufacturerReference" maxlength="300"></div>
     </div>
     <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn" id="cancelWarrantyEditor" type="button">Anulează</button><button class="btn primary" id="generateWarrantyPdf" type="submit">Generează PDF bilingv și arhivează</button></div>
    </form>
   </div>
  </section>
 </div>
 <div id="documentWorkspace">
  <section class="panel context-panel">
   <div class="filters">
    <div class="field"><label for="clientSelect">Client</label><select id="clientSelect"><option value="">Se încarcă clienții...</option></select></div>
    <div class="field"><label for="projectSelect">Proiect</label><select id="projectSelect" disabled><option value="">Selectează mai întâi clientul</option></select></div>
   </div>
   <div class="context-bottom">
    <div class="summary" id="projectSummary"><span class="muted">Selectează clientul și proiectul pentru a vedea dosarul.</span></div>
    <div class="context-actions">
     <button class="btn" id="downloadClientArchive" type="button" disabled>Descarcă dosarul ZIP</button>
     
     <button class="btn" id="reload" type="button">Reîncarcă</button>
    </div>
   </div>
  </section>
 <section class="stats">
  <div class="stat"><small>Documente în proiect</small><strong id="docCount">—</strong></div>
  <div class="stat"><small>Total încasat</small><strong id="paidTotal">—</strong></div>
  <div class="stat"><small>Număr plăți</small><strong id="paymentCount">—</strong></div>
  <div class="stat"><small>Sold rămas</small><strong id="remainingTotal">—</strong></div>
  <div class="stat"><small>Garanții VALMEX</small><strong id="warrantyCount">—</strong></div>
 </section>
 <nav class="tabs main-tabs" aria-label="Secțiuni Documente">
  <button class="tab active" data-view="documents">Dosar documente</button>
  <button class="tab" data-view="upload">Atașează document</button>
  <button class="tab" data-view="payments">Evidența plăților</button>
  <button class="tab" data-view="generate">Generează din ofertă</button>
 </nav>
 <section class="view active" id="view-documents">
  <div class="panel document-list-panel">
   <nav class="doc-category-tabs" aria-label="Categorii documente">
    <button type="button" class="doc-filter active" data-doc-filter="all">Toate</button>
    <button type="button" class="doc-filter" data-doc-filter="offers">Oferte</button>
    <button type="button" class="doc-filter" data-doc-filter="contracts">Contracte</button>
    <button type="button" class="doc-filter" data-doc-filter="financial">Financiar</button>
    <button type="button" class="doc-filter" data-doc-filter="warranties">Certificate</button>
    <button type="button" class="doc-filter" data-doc-filter="protocols">Procese-verbale</button>
    <button type="button" class="doc-filter" data-doc-filter="other">Alte documente</button>
   </nav>
   <div class="doc-filter-grid">
    <div class="field search-field"><label for="docSearch">Căutare</label><input id="docSearch" placeholder="Client, număr sau denumire document"></div>
    <div class="field"><label for="docStatusFilter">Statut</label><select id="docStatusFilter"><option value="">Toate statutele</option><option value="generated">Generat</option><option value="uploaded">Încărcat</option><option value="verified">Verificat</option><option value="acceptata">Ofertă acceptată</option><option value="activa">Garanție activă</option><option value="expirata">Garanție expirată</option><option value="pregatire">În pregătire</option><option value="anulata">Anulată</option></select></div>
    <div class="field"><label for="docSortOrder">Sortare</label><select id="docSortOrder"><option value="date-desc">Cele mai noi</option><option value="date-asc">Cele mai vechi</option><option value="name-asc">Denumire A–Z</option><option value="name-desc">Denumire Z–A</option></select></div>
    <div class="field"><label for="docDateFrom">De la data</label><input id="docDateFrom" type="date"></div>
    <div class="field"><label for="docDateTo">Până la data</label><input id="docDateTo" type="date"></div>
    <div class="field filter-reset-field"><label>&nbsp;</label><button class="btn" id="clearSearch" type="button">Resetează filtrele</button></div>
   </div>
   <div class="list-caption"><strong id="docListTitle">Toate documentele</strong><span class="muted" id="docListCount">0 înregistrări</span></div>
   <div class="tablewrap desktop-doc-table"><table><thead><tr><th>Document</th><th>Număr</th><th>Client / proiect</th><th>Data</th><th>Statut</th><th>Acțiuni</th></tr></thead><tbody id="docRows"><tr><td colspan="6" class="empty">Selectează un proiect.</td></tr></tbody></table></div>
   <div class="doc-card-list" id="docCards"><div class="empty">Selectează un proiect.</div></div>
  </div>
 </section>
 <section class="view" id="view-upload">
  <div class="panel">
   <div class="notice">Încarcă aici documente emise de terți: facturi fiscale, extrase bancare, ordine de plată, autorizații și alte acte. Fișierul este asociat automat clientului și proiectului selectat. Încasările se înregistrează separat în evidența plăților.</div>
   <form id="uploadForm" class="formgrid">
    <div class="field"><label for="docCategory">Tip document *</label><select id="docCategory" required>
     <option value="">Selectează categoria</option>
     <option value="contract">Contract</option><option value="deviz">Deviz</option><option value="act_predare_primire">Act de predare-primire</option><option value="garantie">Certificat de garanție VALMEX</option>
     <option value="factura_fiscala">Factură fiscală emisă (atașament)</option><option value="dovada_plata">Dovadă de plată / extras bancar / ordin de plată</option>
     <option value="autorizatie_construire">Autorizație de construire</option><option value="certificat_urbanism">Certificat de urbanism</option><option value="proiect_tehnic">Proiect tehnic</option>
     <option value="proces_verbal_receptie">Proces-verbal de recepție</option><option value="proces_verbal_lucrari_ascunse">Proces-verbal lucrări ascunse</option>
     <option value="proces_verbal_faze_determinante">Proces-verbal faze determinante</option><option value="certificat_calitate">Certificat de calitate / declarație de performanță</option>
     <option value="garantie_materiale">Certificat de garanție pentru materiale</option><option value="fotografie">Fotografie</option><option value="alt_document">Alt document</option>
    </select></div>
    <div class="field"><label for="docNumber">Număr document (dacă există)</label><input id="docNumber" maxlength="100" placeholder="Numărul de pe document"></div>
    <div class="field"><label for="docDate">Data documentului</label><input id="docDate" type="date"></div>
    <div class="field"><label style="display:flex;align-items:center;gap:8px;min-height:42px"><input id="signedCopy" type="checkbox" style="width:17px;min-height:17px"> Document semnat / scanat</label></div>
    <div class="field"><label for="docFile">Fișier PDF sau imagine</label><input id="docFile" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"></div>
    <div class="field payment-field" hidden><label for="paymentAmount">Suma încasată (MDL) *</label><input id="paymentAmount" type="number" min="0.01" step="0.01"></div>
    <div class="field payment-field" hidden><label for="paymentDate">Data încasării *</label><input id="paymentDate" type="date"></div>
    <div class="field payment-field" hidden><label for="paymentMethod">Metoda de plată</label><select id="paymentMethod"><option value="">Nespecificată</option><option value="transfer_bancar">Transfer bancar</option><option value="numerar">Numerar</option><option value="alta">Altă metodă</option></select></div>
    <div class="field"><label for="docIssuer">Emitent / furnizor (dacă este cazul)</label><input id="docIssuer" maxlength="180" placeholder="Producător sau furnizor"></div>
    <div class="field full"><label for="docNotes">Observații</label><textarea id="docNotes" maxlength="2000" placeholder="Emitent, tipul actului, număr de referință sau alte detalii"></textarea></div>
    <div class="full" style="display:flex;justify-content:flex-end"><button class="btn primary" id="uploadSubmit" type="submit">Salvează în dosarul proiectului</button></div>
   </form>
  </div>
 </section>
 <section class="view" id="view-payments">
  <div class="panel"><div class="toolbar"><strong>Încasări înregistrate</strong><span class="muted" id="paymentAccessNote"></span></div>
   <div class="tablewrap"><table><thead><tr><th>Data</th><th>Suma</th><th>Metoda</th><th>Document justificativ</th><th>Înregistrat la</th></tr></thead><tbody id="paymentRows"><tr><td colspan="5" class="empty">Selectează un proiect.</td></tr></tbody></table></div>
  </div>
 </section>
 <section class="view" id="view-generate">
  <div class="notice">Documentele generate folosesc oferta acceptată a proiectului. Devizul afișează lucrările pe poziții, fără separarea costurilor interne pentru materiale și manoperă. Actul de predare-primire necesită confirmarea cantităților efectiv executate.</div>
  <div class="panel" style="margin-bottom:12px"><div class="field"><label for="quoteSelect">Oferta acceptată</label><select id="quoteSelect"><option value="">Selectează oferta acceptată</option></select></div><div id="quoteInfo" class="muted" style="font-size:12px;margin-top:9px">Alege proiectul pentru a încărca ofertele acceptate.</div></div>
  <div class="cards">
   <article class="actioncard"><h3>Deviz de lucrări</h3><p>Generează devizul din pozițiile ofertei acceptate: denumire, cantitate, unitate, preț unitar și total.</p><button class="btn primary" id="makeEstimate">Generează deviz PDF</button></article>
   <article class="actioncard"><h3>Act de predare-primire</h3><p>Preia lucrările din deviz și permite confirmarea cantităților efectiv predate, a datei și a obiecțiilor.</p><button class="btn primary" id="openHandover">Pregătește actul</button></article>
   <article class="actioncard"><h3>Contract de antrepriză</h3><p>Generează contractul din oferta acceptată, cu datele VALMEX, graficul de achitare și versiunea arhivată.</p><button class="btn primary" id="openContract">Generează contract</button></article>
  </div>
 </section>
</div>
 <section class="document-flow-result" id="documentFlowResult" hidden>
  <div class="flow-result-icon" aria-hidden="true">✓</div>
  <div class="flow-result-content">
   <h2>Document generat și atașat</h2>
   <p id="documentFlowResultMessage">Documentul a fost generat și atașat automat la dosarul proiectului.</p>
   <div class="flow-result-meta"><span><b>Client:</b> <span id="documentFlowResultClient"></span></span><span><b>Proiect:</b> <span id="documentFlowResultProject"></span></span><span><b>Document:</b> <span id="documentFlowResultTitle"></span></span></div>
   <div class="flow-result-actions"><button type="button" id="flowResultOpen">Deschide PDF</button><button type="button" id="flowResultClose">Închide fluxul</button></div>
  </div>
 </section>
</main>
<div class="modal" id="hubPicker"><section class="dialog"><div class="dialoghead"><div><strong id="hubPickerTitle">Selectează clientul</strong><div class="muted" style="font-size:12px;margin-top:4px" id="hubPickerHint">Alege clientul pentru document.</div></div><button class="close" id="hubPickerClose" type="button">×</button></div><div class="dialogbody"><input id="hubPickerSearch" placeholder="Caută după nume, telefon sau cod"><div id="hubPickerList" style="margin-top:13px"></div></div></section></div>
<div class="modal" id="docPreviewModal" role="dialog" aria-modal="true" aria-labelledby="docPreviewTitle">
 <section class="dialog doc-preview-dialog">
  <div class="dialoghead"><div><strong id="docPreviewTitle">Previzualizare document</strong><div class="muted" id="docPreviewMeta" style="font-size:12px;margin-top:4px">Document arhivat în CRM</div></div><button class="close" id="closeDocPreview" type="button" aria-label="Închide previzualizarea">×</button></div>
  <div class="dialogbody doc-preview-body">
   <iframe id="docPreviewFrame" title="Previzualizare document VALMEX"></iframe>
   <div class="doc-preview-actions"><span class="muted">Document salvat în dosarul proiectului.</span><div><button class="btn" id="downloadPreviewDoc" type="button">Descarcă</button><button class="btn primary" id="printPreviewDoc" type="button">Imprimă</button></div></div>
  </div>
 </section>
</div>
<div class="modal" id="contractModal"><section class="dialog"><div class="dialoghead"><strong>Contract de antrepriză VALMEX</strong><button class="close" id="closeContract">×</button></div><div class="dialogbody"><form id="contractForm"><div class="notice">Contractul preia automat oferta acceptată. Autorizația și proiectul tehnic nu sunt câmpuri obligatorii în acest formular. Situația legală a lucrării se verifică separat, după caz.</div><div class="formgrid"><div class="field"><label for="contractObjectType">Tipul proiectului *</label><select id="contractObjectType" required><option value="constructie_noua">Construcție nouă</option><option value="renovare">Renovare</option></select></div><div class="field"><label for="contractDate">Data contractului *</label><input id="contractDate" type="date" required></div><div class="field"><label for="contractStart">Începerea lucrărilor</label><input id="contractStart" type="date"></div><div class="field"><label for="contractEnd">Termen estimat de finalizare</label><input id="contractEnd" type="date"></div><div class="field full"><label for="contractNotes">Condiții / observații suplimentare</label><textarea id="contractNotes" maxlength="3000" placeholder="Condiții convenite cu beneficiarul"></textarea></div></div><h3 style="font-size:15px;margin:20px 0 8px">Graficul de achitare</h3><p class="muted" style="font-size:12px">Introdu tranșele convenite cu clientul. Totalul trebuie să coincidă cu valoarea ofertei acceptate.</p><div id="contractSchedule"></div><div class="summary" id="contractScheduleSummary"></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button type="button" class="btn" id="addScheduleRow">Adaugă tranșă</button><button type="submit" class="btn primary" id="contractSubmit">Generează contract PDF</button></div></form></div></section></div><div class="modal" id="handoverModal"><section class="dialog"><div class="dialoghead"><strong>Confirmă lucrările predate</strong><button class="close" id="closeHandover">×</button></div><div class="dialogbody"><form id="handoverForm"><div class="field"><label for="handoverDate">Data predării *</label><input id="handoverDate" type="date" required></div><div id="handoverItems" style="margin:14px 0"></div><div class="field"><label for="handoverNotes">Obiecții / observații ale clientului</label><textarea id="handoverNotes" maxlength="3000" placeholder="Dacă nu există obiecții, lasă câmpul gol."></textarea></div><div style="display:flex;justify-content:flex-end;margin-top:15px"><button class="btn primary" type="submit">Generează actul PDF</button></div></form></div></section></div>
<div class="modal" id="noteModal" role="dialog" aria-modal="true" aria-labelledby="noteModalTitle">
 <section class="dialog">
  <div class="dialoghead"><div><strong id="noteModalTitle">Notiță / Recalculare ofertă</strong><div class="muted" style="font-size:12px;margin-top:4px">Document de lucru cu total calculat automat.</div></div><button class="close" id="closeNoteModal" type="button" aria-label="Închide">×</button></div>
  <div class="dialogbody">
   <form id="noteForm">
    <div class="formgrid">
     <div class="field full"><label for="noteTitle">Titlul documentului *</label><input id="noteTitle" maxlength="180" required value="Recalculare ofertă"></div>
     <div class="field full"><label for="noteDescription">Descriere generală</label><textarea id="noteDescription" maxlength="3000" placeholder="Descrierea modificărilor sau condițiilor convenite."></textarea></div>
     <div class="field full"><label for="noteDelivery">Livrare / adresă / condiții</label><input id="noteDelivery" maxlength="500" placeholder="Detalii despre livrare"></div>
     <div class="field"><label for="noteDeliveryPrice">Cost livrare (MDL)</label><input id="noteDeliveryPrice" type="number" min="0" step="0.01" value="0"></div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:18px 0 9px"><strong>Poziții și ajustări</strong><button class="btn" id="addNoteRow" type="button">＋ Adaugă poziție</button></div>
    <div id="noteRows" style="display:grid;gap:9px"></div>
    <div class="summary" id="noteSummary" style="display:block;margin-top:14px">
     <div style="display:flex;justify-content:space-between;gap:10px"><span>Total poziții</span><b id="noteLinesTotal">0,00 MDL</b></div>
     <div style="display:flex;justify-content:space-between;gap:10px;margin-top:7px"><span>Livrare</span><b id="noteDeliveryTotal">0,00 MDL</b></div>
     <div style="display:flex;justify-content:space-between;gap:10px;border-top:1px solid #ddd;padding-top:10px;margin-top:10px;font-size:17px"><strong>Total recalculat</strong><strong id="noteGrandTotal">0,00 MDL</strong></div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn" id="cancelNote" type="button">Anulează</button><button class="btn primary" id="generateNotePdf" type="submit">Generează PDF și arhivează</button></div>
   </form>
  </div>
 </section>
</div>
<div id="feedback" role="status" aria-live="polite"></div>
`;
})(window);
