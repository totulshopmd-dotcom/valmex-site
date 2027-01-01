/* VALMEX Document Center — reusable isolated component. */
(function(w,d){
 'use strict';
 const base="https://valmex.md/Crm/";
 const deps=[
  ["supabase-cdn","https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",()=>!!w.supabase],
  ["supabase-service",base+"services/supabase.js",()=>!!w.VALMEX_DB],
  ["auth-service",base+"services/auth.js",()=>!!w.VALMEX_AUTH],
  ["permissions-service",base+"services/permissions.js",()=>!!w.VALMEX_PERMISSIONS],
  ["html2pdf","https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js",()=>!!w.html2pdf],
  ["html2canvas","https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",()=>typeof w.html2canvas==="function"],
  ["qrcode","https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js",()=>!!w.QRCode],
  ["jszip","https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",()=>!!w.JSZip],
  ["jspdf","https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",()=>!!(w.jspdf&&w.jspdf.jsPDF)],
  ["pdf-brand",base+"services/pdf-brand.js?v=20261221-pages8",()=>!!w.VALMEX_PDF_BRAND_HEADER],
  ["template",base+"components/document-center-template.js?v=20261213-flow2",()=>typeof w.VALMEX_DOCUMENT_CENTER_TEMPLATE==="string"],

  ["scanner",base+"components/document-scanner.js?v=20261213-center1",()=>!!d.querySelector('script[data-valmex-document-dep="scanner"][data-loaded="1"]')]
 ];
 const loaded=new Map();
 function load(dep){
  const [key,src,ready]=dep;
  if(ready())return Promise.resolve();
  if(loaded.has(key))return loaded.get(key);
  const promise=new Promise((resolve,reject)=>{
   let existing=d.querySelector('script[data-valmex-document-dep="'+key+'"]');
   if(existing&&existing.dataset.loaded==="1"&&!ready()){existing.remove();existing=null;}
   const script=existing||d.createElement("script");
   script.src=src;script.async=false;script.dataset.valmexDocumentDep=key;
   script.onload=()=>{script.dataset.loaded="1";ready()?resolve():reject(new Error("Dependența "+key+" nu a inițializat serviciul necesar."));};
   script.onerror=()=>reject(new Error("Nu s-a putut încărca dependența "+key+"."));
   if(!existing)d.head.appendChild(script);
  });
  loaded.set(key,promise);
  promise.catch(()=>{if(loaded.get(key)===promise)loaded.delete(key);});
  return promise;
 }
 async function ensureDependencies(){
  for(const dep of deps)if(dep[0]!=="scanner")await load(dep);
 }
 async function mount({host,clientId=null,projectId=null,projectIds=[],operation=null,source="crm",onClose=null}={}){
  if(!host)throw new Error("Este necesar containerul Document Center.");
  if(host.__valmexDocumentCenter){host.__valmexDocumentCenter.destroy();host.__valmexDocumentCenter=null;}
  await ensureDependencies();
  if(!w.VALMEX_DOCUMENT_CENTER_RUNTIME||w.VALMEX_DOCUMENT_CENTER_RUNTIME_VERSION!=="20261221-pages8")throw new Error("Motorul intern Documente nu este disponibil. Reîncarcă modulul.");
  const template=w.VALMEX_DOCUMENT_CENTER_TEMPLATE;
  if(typeof template!=="string"||!template.trim())throw new Error("Șablonul fluxului de generare nu este încărcat.");
  const shadow=host.shadowRoot||host.attachShadow({mode:"open"});
  shadow.innerHTML=template;
  w.__VALMEX_DOCUMENT_CENTER_ROOT=shadow;
  await load(deps.find(x=>x[0]==="scanner"));
  const runtime=w.VALMEX_DOCUMENT_CENTER_RUNTIME;
  const instance=await runtime.mount({host,root:shadow,context:{clientId,projectId,projectIds,operation,source},onClose});
  const api={destroy(){instance.destroy();if(w.__VALMEX_DOCUMENT_CENTER_ROOT===shadow)w.__VALMEX_DOCUMENT_CENTER_ROOT=null;host.__valmexDocumentCenter=null;},root:shadow};
  host.__valmexDocumentCenter=api;
  return api;
 }
 w.VALMEX_DOCUMENT_CENTER={mount};
})(window,document);


/* VALMEX Document Center runtime — bundled locally to avoid a second runtime download. */
/* VALMEX Document Center runtime — isolated mount, no page-level auto-init. */
(function(w){
 'use strict';
 w.VALMEX_DOCUMENT_CENTER_RUNTIME_VERSION="20261221-pages8";
 w.VALMEX_DOCUMENT_CENTER_RUNTIME={
  async mount({host,root,context={},onClose=null}){
   if(!host||!root)throw new Error("Containerul de generare a documentelor lipsește.");
   host.classList.add("document-generation-mode");
   const db=w.VALMEX_DB;
   const $=id=>root.querySelector('[id="'+String(id).replace(/"/g,'\\"')+'"]');
   const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
   const money=v=>Number(v||0).toLocaleString("ro-MD",{minimumFractionDigits:2,maximumFractionDigits:2})+" MDL";
   const dateRO=v=>v?new Date(v+"T00:00:00").toLocaleDateString("ro-RO"):"—";
   const labels={oferta_client:"Ofertă pentru client",prezentare_oferta:"Prezentare vizuală VALMEX",nota_recalculare:"Notiță / Recalculare ofertă",confirmare_avans:"Confirmare de încasare a avansului",contract:"Contract",deviz:"Deviz",act_predare_primire:"Act de predare-primire",factura_fiscala:"Factură fiscală",confirmare_plata:"Încasare înregistrată",dovada_plata:"Dovadă de plată / extras bancar",autorizatie_construire:"Autorizație de construire",certificat_urbanism:"Certificat de urbanism",proiect_tehnic:"Proiect tehnic",proces_verbal_receptie:"Proces-verbal de recepție",proces_verbal_lucrari_ascunse:"Proces-verbal lucrări ascunse",proces_verbal_faze_determinante:"Proces-verbal faze determinante",certificat_calitate:"Certificat de calitate",garantie_materiale:"Certificat de garanție pentru materiale",garantie:"Certificat de garanție VALMEX",fotografie:"Fotografie",alt_document:"Alt document"};
   let profile=null,clients=[],projects=[],selectedClient=null,selectedProject=null,hubOperation=null,hubPickerStep="client",offerProjectOptions=[],pendingDocumentOperation=null,lastGeneratedDocument=null,workflowResultVisible=false,docs=[],payments=[],warranties=[],quotes=[],quoteItems=[],activeQuote=null,contractValue=null,canManageDocs=false,canSeeDocs=false,canManageFinance=false,canSeeFinance=false,canSeeWarranties=false,canSeeQuotes=false,docCategoryFilter="all",previewDocumentRecord=null,previewBlob=null,previewUrl=null;
   let pdfGenerationInProgress=false;
   function toast(t){$("feedback").textContent=t;$("feedback").style.display="block";clearTimeout(toast.timer);toast.timer=setTimeout(()=>$("feedback").style.display="none",4500)}
   function fullName(c){return [c?.first_name,c?.last_name].filter(Boolean).join(" ")}
   function admin(){return ["admin","administrator"].includes(String(profile?.role||"").toLowerCase())}
   async function init(){
    if(!db||!window.VALMEX_AUTH)throw Error("Serviciile CRM nu au fost încărcate.");
    const ctx=await window.VALMEX_AUTH.requireSession();if(!ctx)return;profile=ctx.profile;
    canManageDocs=admin()||profile.permissions.has("documents.manage");canSeeDocs=admin()||["documents.view","clients.view","projects.view"].every(key=>profile.permissions.has(key));
    canSeeWarranties=admin()||profile.permissions.has("warranty.view");canSeeQuotes=admin()||profile.permissions.has("quotes.create");
    canManageFinance=admin()||profile.permissions.has("finance.revenue");canSeeFinance=canManageFinance||admin();
    if(!canSeeDocs){root.querySelector("main").innerHTML='<div class="panel">Pentru acest modul sunt necesare permisiunile Documente, Clienți și Proiecte. Accesul la date financiare rămâne separat.</div>';return}
    await loadClientsProjects();
    $("changeDocumentType").hidden=!canManageDocs;$("scanDocumentButton").hidden=!canManageDocs;
    root.querySelectorAll(".warranty-register-link").forEach(el=>el.hidden=!canSeeWarranties);
    root.querySelectorAll('[data-view="payments"]').forEach(el=>el.hidden=!canSeeFinance);
    $("view-payments").classList.toggle("workflow-hidden",!canSeeFinance);
    root.querySelectorAll('[data-view="upload"]').forEach(el=>el.hidden=!canManageDocs&&!canManageFinance);
    const paymentOption=$("docCategory").querySelector('option[value="confirmare_plata"]');if(paymentOption)paymentOption.hidden=!canManageFinance;
    root.querySelectorAll('[data-operation="payment"]').forEach(el=>el.classList.toggle("workflow-hidden",!canManageFinance));
    root.querySelectorAll('[data-operation="garantie"]').forEach(el=>el.classList.toggle("workflow-hidden",!canSeeWarranties||!admin()));
    root.querySelectorAll('[data-doc-filter="warranties"]').forEach(el=>el.hidden=!canSeeWarranties);
    root.querySelectorAll('[data-operation="contract"],[data-operation="deviz"],[data-operation="act_predare_primire"]').forEach(el=>el.classList.toggle("workflow-hidden",!canSeeQuotes));
    root.querySelectorAll('[data-view="generate"]').forEach(el=>el.hidden=!canSeeQuotes);
    $("view-generate").classList.toggle("workflow-hidden",!canSeeQuotes);
    root.querySelectorAll(".hub-choice").forEach(b=>b.addEventListener("click",()=>startDocumentFlow(b.dataset.operation)));
    $("hubPickerClose").addEventListener("click",()=>{
     $("hubPicker").classList.remove("show");
     if(hubPickerStep==="offer-project")$("documentHubStart").classList.add("show");
     else if(onClose)onClose();
    });
    $("changeDocumentType").addEventListener("click",()=>$("documentHubStart").classList.add("show"));
    $("closeDocTypePicker").addEventListener("click",()=>{if(onClose)onClose();else $("documentHubStart").classList.remove("show")});
    $("flowResultOpen").addEventListener("click",()=>{if(lastGeneratedDocument?.id)openDocument(lastGeneratedDocument.id)});
    $("flowResultClose").addEventListener("click",()=>{if(onClose)onClose()});
    $("scanDocumentButton").addEventListener("click",()=>startDocumentFlow("scan_document"));
   
    $("docStatusFilter").addEventListener("change",renderDocs);$("docSortOrder").addEventListener("change",renderDocs);
    $("docDateFrom").addEventListener("change",renderDocs);$("docDateTo").addEventListener("change",renderDocs);
    root.querySelectorAll("[data-doc-filter]").forEach(b=>b.addEventListener("click",()=>{docCategoryFilter=b.dataset.docFilter;root.querySelectorAll("[data-doc-filter]").forEach(x=>x.classList.toggle("active",x===b));renderDocs()}));
    $("closeDocPreview").addEventListener("click",closeDocumentPreview);
    $("docPreviewModal").addEventListener("click",e=>{if(e.target===$("docPreviewModal"))closeDocumentPreview()});
    $("downloadPreviewDoc").addEventListener("click",downloadPreviewDocument);
    $("printPreviewDoc").addEventListener("click",printPreviewDocument);
    $("hubPickerSearch").addEventListener("input",renderHubPicker);
    $("hubPickerList").addEventListener("click",handleHubPickerClick);
    $("clientSelect").addEventListener("change",onClientChange);
    $("projectSelect").addEventListener("change",onProjectChange);
    $("docSearch").addEventListener("input",renderDocs);
    $("clearSearch").addEventListener("click",()=>{$("docSearch").value="";$("docStatusFilter").value="";$("docSortOrder").value="date-desc";$("docDateFrom").value="";$("docDateTo").value="";docCategoryFilter="all";root.querySelectorAll("[data-doc-filter]").forEach(x=>x.classList.toggle("active",x.dataset.docFilter==="all"));renderDocs()});
    $("reload").addEventListener("click",reloadAll);
    $("downloadClientArchive").addEventListener("click",downloadClientArchive);
    $("docCategory").addEventListener("change",togglePaymentFields);
    $("uploadForm").addEventListener("submit",saveUpload);
    $("quoteSelect").addEventListener("change",selectQuote);
    $("makeEstimate").addEventListener("click",generateEstimate);
    $("openHandover").addEventListener("click",openHandover);
    $("openContract").addEventListener("click",openContract);
    $("closeContract").addEventListener("click",()=>$("contractModal").classList.remove("show"));
    $("contractForm").addEventListener("submit",generateContract);
    $("addScheduleRow").addEventListener("click",()=>addScheduleRow());
    $("closeHandover").addEventListener("click",()=>$("handoverModal").classList.remove("show"));
    $("handoverForm").addEventListener("submit",generateHandover);
    $("closeNoteModal").addEventListener("click",closeNoteEditor);$("cancelNote").addEventListener("click",closeNoteEditor);
    $("addNoteRow").addEventListener("click",()=>addNoteRow());
    $("noteRows").addEventListener("input",updateNoteTotals);$("noteRows").addEventListener("change",updateNoteTotals);
    $("noteRows").addEventListener("click",e=>{const b=e.target.closest("[data-remove-note-row]");if(b){b.closest(".note-row").remove();updateNoteTotals()}});
    $("noteDeliveryPrice").addEventListener("input",updateNoteTotals);
    $("noteForm").addEventListener("submit",generateNotePdf);
    $("closeWarrantyEditor").addEventListener("click",()=>$("warrantyEditorModal").classList.remove("show"));
    $("cancelWarrantyEditor").addEventListener("click",()=>$("warrantyEditorModal").classList.remove("show"));
    $("warrantyEditorModal").addEventListener("click",e=>{if(e.target===$("warrantyEditorModal"))$("warrantyEditorModal").classList.remove("show")});
    $("warrantyAcceptanceDate").addEventListener("change",()=>{$("warrantyEndDate").value=$("warrantyAcceptanceDate").value?warrantyEndDate($("warrantyAcceptanceDate").value):""});
    $("warrantyAcceptanceDocument").addEventListener("change",()=>{const selected=docs.find(d=>d.id===$("warrantyAcceptanceDocument").value);if(selected?.document_date){$("warrantyAcceptanceDate").value=String(selected.document_date).slice(0,10);$("warrantyEndDate").value=warrantyEndDate($("warrantyAcceptanceDate").value)}});
    $("warrantyCategory").addEventListener("change",()=>{
     const defaults=warrantyDefaultsFor($("warrantyCategory").value);
     $("warrantyCoverage").value=defaults.coverage;$("warrantyCoverageRu").value=defaults.coverageRu;
    });
    $("warrantyEditorForm").addEventListener("submit",generateWarranty);
    root.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
    await openProjectContextFromUrl();
   }
   function showDocumentTypePicker(client,projectList=[]){
    const hint=$("documentHubStart").querySelector(".dialoghead .muted");
    if(hint){
     hint.textContent=context.source==="offer"
      ?"Client: "+fullName(client)+". Alege documentul, apoi selectează proiectul în care va fi generat și atașat."
      :"Client: "+fullName(client)+(projectList[0]?" · Proiect: "+(projectList[0].project_code||projectList[0].title)+". Datele vor fi preluate automat.":"");
    }
    $("documentHubStart").classList.add("show");
   }
   async function openProjectContextFromUrl(){
    const clientId=context.clientId||null,projectId=context.projectId||null,operation=context.operation||null;
    if(!clientId)return;
    const targetClient=clients.find(c=>c.id===clientId);
    if(!targetClient){toast("Clientul transmis nu mai este disponibil în CRM.");return}
    selectedClient=targetClient;$("clientSelect").value=targetClient.id;onClientChange();
    if(context.source==="offer"){
     const ids=[...new Set([...(Array.isArray(context.projectIds)?context.projectIds:[]),projectId].filter(Boolean))];
     offerProjectOptions=ids.map(id=>projects.find(p=>p.id===id)).filter(p=>p&&p.client_id===targetClient.id);
     if(!offerProjectOptions.length){toast("Oferta nu are proiecte active asociate pentru atașarea documentului.");return}
     selectedProject=null;$("projectSelect").value="";
     if(operation==="hub_show"||!operation){showDocumentTypePicker(targetClient,offerProjectOptions);return}
     await startDocumentFlow(operation);return;
    }
    if(!projectId)return;
    const targetProject=projects.find(p=>p.id===projectId);
    if(!targetProject||targetProject.client_id!==targetClient.id){toast("Proiectul transmis nu aparține clientului selectat sau nu mai este disponibil.");return}
    selectedProject=targetProject;$("projectSelect").value=targetProject.id;
    await onProjectChange();
    if(operation==="hub_show"||!operation){if(operation==="hub_show")showDocumentTypePicker(targetClient,[targetProject]);return}
    await startDocumentFlow(operation);
   }
   function warrantyDefaultsFor(category){
    const map={acoperis:["Sunt acoperite lucrările de montaj al învelitorii și accesoriilor prevăzute în contract/deviz și executate de VALMEX.","Покрываются работы по монтажу кровельного покрытия и комплектующих, предусмотренных договором/сметой и выполненных VALMEX."],fatada_amk:["Sunt acoperite lucrările de montaj al sistemului de fațadă AMK și elementele de fixare incluse în contract/deviz și executate de VALMEX.","Покрываются работы по монтажу фасадной системы AMK и крепёжных элементов, включённых в договор/смету и выполненных VALMEX."],fatada_decorativa:["Sunt acoperite lucrările de pregătire, montaj și finisare a fațadei decorative incluse în contract/deviz și executate de VALMEX.","Покрываются подготовительные, монтажные и отделочные работы по декоративному фасаду, включённые в договор/смету и выполненные VALMEX."],pavaj:["Sunt acoperite lucrările de pregătire a stratului suport și montajul pavajului prevăzute în contract/deviz și executate de VALMEX.","Покрываются работы по подготовке основания и укладке мощения, предусмотренные договором/сметой и выполненные VALMEX."]};
    const v=map[category]||["Sunt acoperite exclusiv operațiunile descrise în contract/deviz și executate de VALMEX.","Покрываются исключительно операции, указанные в договоре/смете и выполненные VALMEX."];
    return {coverage:v[0],coverageRu:v[1]};
   }
   function warrantyEndDate(date){const a=date.split("-").map(Number),y=a[0]+5,m=a[1],d=Math.min(a[2],new Date(y,m,0).getDate());return [y,String(m).padStart(2,"0"),String(d).padStart(2,"0")].join("-")}
   async function openWarrantyEditor(){
    if(!canSeeWarranties||!admin()){toast("Emiterea certificatelor de garanție este permisă numai administratorului.");return}
    if(!selectedClient||!selectedProject||selectedProject.client_id!==selectedClient.id||selectedProject.status!=="finalizat"){toast("Este necesar un proiect finalizat și recepționat.");return}
    const accepted=docs.filter(d=>["act_predare_primire","act_receptie","proces_verbal_receptie","protocol_receptie","receptie"].includes(d.category));
    if(!accepted.length){toast("În dosarul proiectului lipsește documentul de predare sau recepție.");return}
    $("warrantyClient").value=fullName(selectedClient)+" · "+(selectedClient.client_code||"");
    $("warrantyProject").value=(selectedProject.project_code||"")+" · "+selectedProject.title;
    $("warrantyContextLabel").textContent=fullName(selectedClient)+" · "+(selectedProject.project_code||selectedProject.title);
    $("warrantyAcceptanceDocument").innerHTML='<option value="">Selectează documentul</option>'+accepted.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.file_name||d.document_number||d.category)+'</option>').join("");
    const preferred=accepted.find(d=>d.category==="act_predare_primire")||accepted[0];
    $("warrantyAcceptanceDocument").value=preferred.id;
    const result=await db.from("contracts").select("id,contract_code,title,status").eq("project_id",selectedProject.id).neq("status","anulat").order("created_at",{ascending:false});
    if(result.error){toast("Contractele nu au putut fi încărcate: "+result.error.message);return}
    $("warrantyContract").innerHTML='<option value="">Fără contract asociat</option>'+(result.data||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.contract_code||"Contract")+" · "+esc(x.title||"")+'</option>').join("");
    $("warrantyContract").value=(result.data||[]).find(x=>x.status==="semnat")?.id||(result.data||[])[0]?.id||"";
    const t="VALMEX acordă o garanție de 5 ani pentru execuția lucrărilor indicate în prezentul certificat, în limitele contractului, ofertei acceptate și devizului. Termenul începe la data recepției lucrărilor. Defectele imputabile executării necorespunzătoare se examinează și se remediază în condițiile contractului și ale legislației aplicabile.";
    const tr="VALMEX предоставляет гарантию сроком 5 лет на выполнение работ, указанных в настоящем сертификате, в пределах договора, принятого предложения и сметы. Срок исчисляется с даты приёмки работ. Недостатки, относимые к ненадлежащему выполнению работ, рассматриваются и устраняются в соответствии с договором и применимым законодательством.";
    const ex="Garanția nu acoperă defectele cauzate de intervenții ulterioare ale beneficiarului sau terților, deteriorări mecanice după recepție, exploatare ori întreținere contrară instrucțiunilor, materiale furnizate de beneficiar sau evenimente independente de execuție. Excluderile se aplică numai dacă există legătură cauzală cu defectul reclamat și nu limitează drepturile legale.";
    const xr="Гарантия не распространяется на дефекты, вызванные последующими вмешательствами заказчика или третьих лиц, механическими повреждениями после приёмки, неправильной эксплуатацией или обслуживанием, материалами заказчика либо событиями, не связанными с выполнением работ. Исключения применяются только при наличии причинной связи и не ограничивают законные права заказчика.";
    const kind=String(selectedProject.work_type||selectedProject.title||"").toLowerCase();
    const cov=kind.includes("acoper")?["Sunt acoperite lucrările de montaj al învelitorii și accesoriilor prevăzute în contract/deviz și executate de VALMEX.","Покрываются работы по монтажу кровельного покрытия и комплектующих, предусмотренных договором/сметой и выполненных VALMEX."]:["Sunt acoperite exclusiv operațiunile descrise în contract/deviz și executate de VALMEX.","Покрываются исключительно операции, указанные в договоре/смете и выполненные VALMEX."];
    $("warrantyTerms").value=t;$("warrantyTermsRu").value=tr;$("warrantyExclusions").value=ex;$("warrantyExclusionsRu").value=xr;$("warrantyCoverage").value=cov[0];$("warrantyCoverageRu").value=cov[1];
    const sourceDate=preferred.document_date||"";$("warrantyAcceptanceDate").value=sourceDate;$("warrantyEndDate").value=sourceDate?warrantyEndDate(sourceDate):"";
    $("warrantyCategory").value=kind.includes("amk")?"fatada_amk":kind.includes("acoper")?"acoperis":kind.includes("fatad")?"fatada_decorativa":kind.includes("pavaj")?"pavaj":kind.includes("gard")?"gard":kind.includes("poart")?"poarta":kind.includes("renov")?"renovare":"alta";
    $("warrantyEditorModal").classList.add("show");
   }
   function warrantyPage(w,ru){
    const get=id=>$(id).value.trim(),lang=ru?{title:"ГАРАНТИЙНЫЙ СЕРТИФИКАТ",client:"Заказчик",address:"Адрес объекта",project:"Проект",terms:"Условия гарантии",coverage:"Работы, покрываемые гарантией",exclusions:"Исключения и ограничения",page:"СТРАНИЦА 2/2 · РУССКИЙ"}:{title:"CERTIFICAT DE GARANȚIE",client:"Beneficiar",address:"Adresa lucrării",project:"Proiect",terms:"Condițiile garanției",coverage:"Lucrări acoperite",exclusions:"Excluderi și limite",page:"PAGINA 1/2 · ROMÂNĂ"};
    const startDate=get("warrantyAcceptanceDate"),endDate=w.end_date||warrantyEndDate(startDate),date=ru?new Date(startDate+"T00:00:00").toLocaleDateString("ru-RU"):dateRO(startDate),endDateLabel=ru?new Date(endDate+"T00:00:00").toLocaleDateString("ru-RU"):dateRO(endDate);
    const category=$("warrantyCategory").selectedOptions[0]?.textContent||"—",contract=$("warrantyContract").selectedOptions[0]?.textContent||"—";
    const fields=ru?["warrantyTermsRu","warrantyCoverageRu","warrantyExclusionsRu"]:["warrantyTerms","warrantyCoverage","warrantyExclusions"];
    const text=(id)=>esc(get(id)||"—");
    const details=[[lang.client,fullName(selectedClient)],[lang.address,selectedProject.address||selectedClient.address||selectedClient.locality||"—"],[lang.project,selectedProject.title],["Categorie / Категория",category],["Contract / Договор",contract]];
    return '<article class="warranty-page" style="box-sizing:border-box;width:794px;height:1123px;overflow:hidden;padding:38px 38px 32px;background:#fff;color:#202124;font:10px Arial,sans-serif;position:relative;page-break-after:'+(ru?"auto":"always")+';break-after:'+(ru?"auto":"page")+'">'+window.VALMEX_PDF_BRAND_HEADER()+'<div style="text-align:center;color:#e30613;font-weight:bold;margin:10px 0">'+lang.page+'</div><h1 style="text-align:center;font-size:20px">'+lang.title+'</h1><div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0"><span>Nr. / № <b>'+esc(w.warranty_code)+'</b></span><div id="warrantyQr'+(ru?"Ru":"Ro")+'" style="width:76px;height:76px"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:8px">'+details.map(x=>'<div style="border:1px solid #ddd;padding:7px"><small>'+esc(x[0])+'</small><br><b>'+esc(x[1])+'</b></div>').join("")+'</div><h3>Garanție / Гарантия · 5 '+(ru?"лет":"ani")+'</h3><p>'+date+' – '+endDateLabel+'</p><h3>1. '+lang.terms+'</h3><p style="line-height:1.4;white-space:pre-wrap">'+text(fields[0])+'</p><h3>2. '+lang.coverage+'</h3><p style="line-height:1.4;white-space:pre-wrap">'+text(fields[1])+'</p><h3>3. '+lang.exclusions+'</h3><p style="line-height:1.4;white-space:pre-wrap">'+text(fields[2])+'</p><h3>4. '+(ru?"Материалы и гарантия производителя":"Materiale și garanția producătorului")+'</h3><p>'+text(ru?"warrantyMaterialsRu":"warrantyMaterials")+'</p><p>'+text(ru?"warrantyManufacturerRu":"warrantyManufacturer")+'</p><p>'+esc(get("warrantyManufacturerReference")||"—")+'</p><p style="margin-top:16px">'+(ru?"Обращения: +373 780 26212 · Valmex.md@gmail.com":"Solicitări: +373 780 26212 · Valmex.md@gmail.com")+'</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:28px"><div>________________________<br>'+(ru?"Заказчик · подпись":"Beneficiar · semnătură")+'</div><div>________________________<br>VALMEX · '+esc(profile.full_name||"")+'</div></div><div style="position:absolute;bottom:16px;left:38px;right:38px;border-top:1px solid #ddd;padding-top:6px;font-size:8px">VALMEX.MD · '+esc(selectedProject.project_code||"")+' · '+lang.page+'</div></article>';
   }
   async function generateWarranty(e){
    e.preventDefault();if(!admin()||selectedProject?.status!=="finalizat")return;
    const date=$("warrantyAcceptanceDate").value,category=$("warrantyCategory").value,acceptance=$("warrantyAcceptanceDocument").value;
    if(!date||!category||!acceptance||date>new Date().toISOString().slice(0,10)){toast("Verifică categoria, data recepției și documentul de recepție.");return}
    const ids=["warrantyTerms","warrantyTermsRu","warrantyCoverage","warrantyCoverageRu","warrantyExclusions","warrantyExclusionsRu"];
    if(ids.some(id=>!$(id).value.trim())){toast("Completează toate câmpurile obligatorii în română și rusă.");return}
    const btn=$("generateWarrantyPdf");btn.disabled=true;let issued=null;
    try{
     const result=await db.rpc("valmex_issue_warranty",{p_project_id:selectedProject.id,p_client_id:selectedClient.id,p_contract_id:$("warrantyContract").value||null,p_work_category:category,p_acceptance_date:date,p_acceptance_document_id:acceptance,p_warranty_terms:$("warrantyTerms").value.trim(),p_coverage_details:$("warrantyCoverage").value.trim(),p_exclusions:$("warrantyExclusions").value.trim(),p_warranty_terms_ru:$("warrantyTermsRu").value.trim(),p_coverage_details_ru:$("warrantyCoverageRu").value.trim(),p_exclusions_ru:$("warrantyExclusionsRu").value.trim(),p_materials_details:$("warrantyMaterials").value.trim()||null,p_materials_details_ru:$("warrantyMaterialsRu").value.trim()||null,p_manufacturer_warranty_terms:$("warrantyManufacturer").value.trim()||null,p_manufacturer_warranty_terms_ru:$("warrantyManufacturerRu").value.trim()||null,p_manufacturer_warranty_reference:$("warrantyManufacturerReference").value.trim()||null});
     if(result.error)throw result.error;issued=Array.isArray(result.data)?result.data[0]:result.data;if(!issued?.id||!issued?.warranty_code)throw Error("Înregistrarea certificatului nu a returnat codul unic.");
     const warrantyHtml='<div style="display:block;width:794px;background:#fff">'+warrantyPage(issued,false)+warrantyPage(issued,true)+'</div>';
     await makePdf(warrantyHtml,"garantie",issued.warranty_code,{warranty_id:issued.id,languages:["ro","ru"],page_count:2,print_mode:"duplex-long-edge",guarantee_execution_years:5,manufacturer_warranty_separate:true,acceptance_document_id:acceptance},async holder=>{
      const QR=window.QRCode;
      if(QR){
       const verifyUrl="https://valmex.md/verificare-garantie.html?code="+encodeURIComponent(issued.warranty_code);
       ["warrantyQrRo","warrantyQrRu"].forEach(id=>{const node=holder.querySelector("#"+id);if(node)new QR(node,{text:verifyUrl,width:76,height:76,correctLevel:QR.CorrectLevel.M})});
      }
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const pages=Array.from(holder.querySelectorAll(".warranty-page"));
      if(pages.length!==2)throw Error("Certificatul trebuie să aibă două pagini.");
      pages.forEach(page=>{
       if(typeof window.VALMEX_PDF_COMPACT_CONTENT==="function")window.VALMEX_PDF_COMPACT_CONTENT(page,page.clientHeight-6);
      });
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const overflow=pages.find(p=>p.scrollHeight>p.clientHeight+8);
      if(overflow)throw Error("Conținutul depășește limita lizibilă a foii A4 după compactare. Redu textul înainte de emitere.");
     });
     $("warrantyEditorModal").classList.remove("show");warranties.unshift({id:issued.id,warranty_code:issued.warranty_code,status:issued.status||"activa",warranty_type:"lucrari",start_date:issued.start_date||date,end_date:issued.end_date||warrantyEndDate(date),issued_at:new Date().toISOString(),created_at:new Date().toISOString()});renderStats();renderDocs();toast("Certificatul "+issued.warranty_code+" a fost generat și atașat automat la proiectul "+(selectedProject.project_code||"")+".");switchView("documents");
    }catch(err){console.error(err);toast(issued?"Certificatul "+issued.warranty_code+" a fost înregistrat, dar PDF-ul nu a putut fi arhivat: "+err.message:"Certificatul nu a fost emis: "+err.message)}
    finally{btn.disabled=false}
   }

   async function startDocumentFlow(operation){
    if(!canSeeDocs){toast("Contul nu are permisiunea de vizualizare a documentelor.");return}
    $("documentHubStart").classList.remove("show");workflowResultVisible=false;lastGeneratedDocument=null;$("documentFlowResult").hidden=true;$("flowResultOpen").hidden=false;
    if(["avans","contract","deviz","nota_recalculare","act_predare_primire","garantie","upload_signed","invoice","scan_document","upload_document"].includes(operation)&&!canManageDocs){toast("Contul nu are permisiunea de administrare a documentelor.");return}
    if(operation==="payment"&&!canManageFinance){toast("Contul nu are permisiunea de înregistrare a încasărilor.");return}
    if(context.source==="offer"&&offerProjectOptions.length){
     hubOperation=operation;hubPickerStep="offer-project";$("hubPickerSearch").value="";
     $("hubPickerTitle").textContent="Selectează proiectul";
     $("hubPickerHint").textContent="Client: "+fullName(selectedClient)+". Alege proiectul în care va fi atașat documentul.";
     $("hubPickerSearch").placeholder="Caută după cod sau denumirea proiectului";
     renderHubPicker();$("hubPicker").classList.add("show");return;
    }
    if(selectedClient&&selectedProject){await executeDocumentOperation(operation);return}
    hubOperation=operation;hubPickerStep="client";$("hubPickerSearch").value="";
    $("hubPickerTitle").textContent="Selectează clientul";$("hubPickerHint").textContent="Alege clientul pentru documentul selectat.";
    $("hubPickerSearch").placeholder="Caută după nume, telefon sau cod";
    renderHubPicker();$("hubPicker").classList.add("show");
   }
   async function executeDocumentOperation(operation){
    if(!selectedClient||!selectedProject||selectedProject.client_id!==selectedClient.id){toast("Selectează un client și un proiect valid înainte de generare.");return}
    if(operation==="garantie"){
     if(!canSeeWarranties||!admin()){toast("Emiterea certificatelor de garanție este permisă numai administratorului.");return}
     openWarrantyEditor();return;
    }
    if(["contract","deviz","act_predare_primire"].includes(operation)&&!canSeeQuotes){toast("Contul nu are permisiunea de vizualizare a ofertelor.");return}
    if(operation==="avans"){
     const existingReceipts=docs.filter(d=>d.category==="confirmare_avans");
     const promptText=(existingReceipts.length?"Există deja "+existingReceipts.length+" confirmări de avans în dosarul acestui proiect.\n\n":"")+"Dorești să emiți o confirmare NOUĂ de avans?";
     if(window.confirm(promptText))await generateAdvanceConfirmation();return;
    }
    if(operation==="nota_recalculare"){openNoteEditor();return}
    if(["upload_signed","invoice","payment","scan_document","upload_document"].includes(operation)){
     if(operation==="payment"&&!canManageFinance){toast("Contul nu are permisiunea de înregistrare a încasărilor.");return}
     switchView("upload");
     $("docCategory").value=operation==="payment"?"confirmare_plata":operation==="invoice"?"factura_fiscala":operation==="upload_signed"?"contract":"alt_document";
     $("signedCopy").checked=operation==="upload_signed";togglePaymentFields();
     if(operation==="scan_document")$("docNotes").placeholder="Document scanat și atașat direct la fișa proiectului.";
     if(operation==="upload_signed")$("docNotes").placeholder="Document semnat și scanat; verifică numărul și data documentului.";
     if(operation==="upload_document")$("docNotes").placeholder="Document asociat automat clientului și proiectului selectat.";
     if(operation==="invoice")$("docNotes").placeholder="Precizează tipul actului: factură fiscală, extras bancar, ordin de plată, autorizație sau alt document extern.";
     return;
    }
    if(["contract","deviz","act_predare_primire"].includes(operation)){
     if(!canSeeQuotes){toast("Contul nu are permisiunea de vizualizare a ofertelor.");return}
     if(!quotes.length){toast("Acest proiect nu are o ofertă acceptată asociată. Verifică registrul ofertelor.");return}
     pendingDocumentOperation=null;switchView("generate");
     if(quotes.length===1){
      $("quoteSelect").value=quotes[0].id;await selectQuote();
      const action={contract:"openContract",deviz:"makeEstimate",act_predare_primire:"openHandover"}[operation];
      $(action)?.click();
     }else{
      pendingDocumentOperation=operation;
      $("quoteInfo").textContent="Proiectul are "+quotes.length+" oferte acceptate. Selectează oferta corectă; formularul documentului se va deschide automat.";
      $("quoteSelect").focus();
     }
    }
   }
   function renderHubPicker(){
    const q=$("hubPickerSearch").value.trim().toLocaleLowerCase("ro"),picker=$("hubPickerList");
    if(hubPickerStep==="client"){
     const list=clients.filter(c=>[c.client_code,fullName(c),c.phone,c.locality].join(" ").toLocaleLowerCase("ro").includes(q));
     picker.innerHTML=list.length?list.map(c=>'<button type="button" class="pickrow" data-hub-client="'+esc(c.id)+'" style="width:100%;text-align:left;background:#fff"><span><strong>'+esc(fullName(c))+'</strong><small>'+esc(c.client_code||"")+' · '+esc(c.phone||"")+' · '+esc(c.locality||"")+'</small></span><span class="pill">Selectează</span></button>').join(""):'<div class="empty">Nu există clienți care corespund căutării.</div>';
     return;
    }
    const options=hubPickerStep==="offer-project"?offerProjectOptions:projects.filter(p=>p.client_id===selectedClient?.id);
    const filtered=options.filter(p=>[p.project_code,p.title,p.work_type,p.address].join(" ").toLocaleLowerCase("ro").includes(q));
    const back=hubPickerStep==="offer-project"?'<button type="button" class="btn" id="hubBackDocumentTypes" style="margin-bottom:10px">← Înapoi la documente</button>':'<button type="button" class="btn" id="hubBackClient" style="margin-bottom:10px">← Schimbă clientul</button>';
    picker.innerHTML=back+(filtered.length?filtered.map(p=>'<button type="button" class="pickrow" '+(hubPickerStep==="offer-project"?'data-offer-project="':'data-hub-project="')+esc(p.id)+'" style="width:100%;text-align:left;background:#fff"><span><strong>'+esc(p.project_code||"")+' · '+esc(p.title)+'</strong><small>'+esc(p.address||selectedClient?.address||selectedClient?.locality||"")+" · "+esc(p.status||"")+'</small></span><span class="pill">Alege proiectul</span></button>').join(""):'<div class="empty">Clientul nu are proiecte asociate acestei selecții.</div>');
   }
   async function handleHubPickerClick(e){
    const clientButton=e.target.closest("[data-hub-client]");
    if(clientButton){
     selectedClient=clients.find(c=>c.id===clientButton.dataset.hubClient)||null;if(!selectedClient)return;
     if(hubOperation==="archive"){
      $("hubPicker").classList.remove("show");$("documentWorkspace").classList.remove("workflow-hidden");
      $("clientSelect").value=selectedClient.id;onClientChange();$("downloadClientArchive").disabled=false;downloadClientArchive();return;
     }
     hubPickerStep="project";$("hubPickerSearch").value="";$("hubPickerTitle").textContent="Selectează proiectul";
     $("hubPickerHint").textContent="Proiecte asociate clientului "+fullName(selectedClient);$("hubPickerSearch").placeholder="Caută după cod sau denumirea proiectului";
     renderHubPicker();return;
    }
    if(e.target.closest("#hubBackDocumentTypes")){$("hubPicker").classList.remove("show");$("documentHubStart").classList.add("show");return}
    if(e.target.closest("#hubBackClient")){
     selectedClient=null;hubPickerStep="client";$("hubPickerSearch").value="";$("hubPickerTitle").textContent="Selectează clientul";
     $("hubPickerHint").textContent="Alege clientul pentru documentul selectat.";$("hubPickerSearch").placeholder="Caută după nume, telefon sau cod";
     renderHubPicker();return;
    }
    const offerButton=e.target.closest("[data-offer-project]"),projectButton=e.target.closest("[data-hub-project]");
    const projectId=offerButton?.dataset.offerProject||projectButton?.dataset.hubProject;if(!projectId)return;
    const project=projects.find(p=>p.id===projectId);
    if(!project||!selectedClient||project.client_id!==selectedClient.id){toast("Proiectul selectat nu aparține clientului ales.");return}
    selectedProject=project;$("clientSelect").value=selectedClient.id;onClientChange();$("projectSelect").value=project.id;
    $("hubPicker").classList.remove("show");
    try{await onProjectChange();await executeDocumentOperation(hubOperation)}
    catch(error){toast("Proiectul a fost selectat, dar datele necesare documentului nu s-au încărcat: "+(error.message||String(error)))}
   }
   async function loadClientsProjects(){
    const [cl,pr]=await Promise.all([
     fetchAllProjectRows(()=>db.from("clients").select("id,client_code,first_name,last_name,phone,email,locality,address").is("deleted_at",null).order("last_name")),
     fetchAllProjectRows(()=>db.from("projects").select("id,project_code,client_id,title,work_type,status,address,created_at,is_converted").is("deleted_at",null).order("created_at",{ascending:false}))
    ]);
    if(cl.error)throw cl.error;if(pr.error)throw pr.error;clients=cl.data||[];projects=pr.data||[];
    $("clientSelect").innerHTML='<option value="">Selectează clientul</option>'+clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(fullName(c))+' · '+esc(c.phone)+' · '+esc(c.client_code)+'</option>').join("");
   }
   function onClientChange(){
    selectedClient=clients.find(c=>c.id===$("clientSelect").value)||null;selectedProject=null;
    $("downloadClientArchive").disabled=!selectedClient;
    const list=selectedClient?projects.filter(p=>p.client_id===selectedClient.id):[];
    $("projectSelect").disabled=!list.length;
    $("projectSelect").innerHTML='<option value="">'+(list.length?"Selectează proiectul":"Clientul nu are proiecte asociate")+'</option>'+list.map(p=>'<option value="'+p.id+'">'+esc(p.title)+' · '+esc(p.project_code)+'</option>').join("");
    clearProjectData();
   }
   async function onProjectChange(){selectedProject=projects.find(p=>p.id===$("projectSelect").value)||null;if(!selectedProject){clearProjectData();return}try{await loadProjectData()}catch(e){toast("Nu s-au putut încărca datele proiectului: "+e.message);throw e}}
   function clearProjectData(){docs=[];payments=[];warranties=[];quotes=[];quoteItems=[];activeQuote=null;contractValue=null;$("projectSummary").innerHTML='<span class="muted">Alege proiectul clientului.</span>';renderStats();renderDocs();renderPayments();$("quoteSelect").innerHTML='<option value="">Selectează oferta acceptată</option>';$("quoteInfo").textContent="Alege proiectul pentru a încărca ofertele acceptate."}
   async function fetchAllProjectRows(buildQuery,pageSize=1000){
    const all=[];let from=0;
    while(true){
     const {data,error}=await buildQuery().range(from,from+pageSize-1);
     if(error)throw error;
     const page=data||[];all.push(...page);
     if(page.length<pageSize)break;
     from+=pageSize;
    }
    return {data:all,error:null};
   }
   async function loadProjectData(){
    const pid=selectedProject.id;
    const requests=[fetchAllProjectRows(()=>db.from("documents").select("id,client_id,project_id,file_name,storage_path,category,document_number,document_date,version,metadata,verification_status,verified_at,verified_by,related_document_id,created_at,uploaded_by").eq("project_id",pid).order("created_at",{ascending:false}))];
    const requestKeys=["documents"];
    if(canSeeWarranties){requests.push(fetchAllProjectRows(()=>db.from("warranties").select("id,warranty_code,status,warranty_type,start_date,end_date,issued_at,created_at").eq("project_id",pid)));requestKeys.push("warranties")}
    if(canSeeQuotes){requestKeys.push("quotations");requests.push(Promise.resolve({data:[],error:null}))}
    if(canSeeFinance){requests.push(fetchAllProjectRows(()=>db.from("payments").select("id,amount,payment_date,method,notes,document_id,contract_id,created_at").eq("project_id",pid).order("payment_date",{ascending:false})));requestKeys.push("payments");requests.push(db.from("contracts").select("id,contract_value,status,version,created_at").eq("project_id",pid).neq("status","anulat").order("version",{ascending:false}).limit(50));requestKeys.push("contracts")}
    const results=await Promise.all(requests),dataByKey={};
    results.forEach((result,i)=>{if(result.error)throw result.error;dataByKey[requestKeys[i]]=result.data||[]});
    docs=dataByKey.documents||[];warranties=dataByKey.warranties||[];quotes=[];if(canSeeQuotes){const {data:links,error:linkError}=await db.from("quotation_projects").select("quotation_id").eq("project_id",pid);if(linkError)throw linkError;const quoteIds=[...new Set([...(links||[]).map(x=>x.quotation_id)])];const {data:legacyQuotes,error:legacyError}=await db.from("quotations").select("id").eq("project_id",pid);if(legacyError)throw legacyError;for(const x of legacyQuotes||[])if(!quoteIds.includes(x.id))quoteIds.push(x.id);if(quoteIds.length){const {data:linkedQuotes,error:quoteError}=await db.from("quotations").select("id,quotation_code,version,title,status,issue_date,valid_until,terms,notes,is_current,discount_percent,payment_schedule").in("id",quoteIds).eq("status","acceptata").eq("is_current",true).order("created_at",{ascending:false});if(quoteError)throw quoteError;quotes=linkedQuotes||[]}}payments=dataByKey.payments||[];const contractRows=dataByKey.contracts||[];const signed=contractRows.find(x=>["semnat","executare","executat"].includes(x.status));contractValue=signed?Number(signed.contract_value):null;
    $("projectSummary").innerHTML='<span><b>'+esc(selectedClient.client_code)+'</b> · '+esc(fullName(selectedClient))+'</span><span><b>'+esc(selectedProject.project_code)+'</b> · '+esc(selectedProject.title)+'</span><span>'+esc(selectedProject.address||selectedClient.address||"Adresă necompletată")+'</span>';
    $("quoteSelect").innerHTML='<option value="">Selectează oferta acceptată</option>'+quotes.map(q=>'<option value="'+q.id+'">'+esc(q.quotation_code)+' · v'+q.version+' · '+esc(q.title)+'</option>').join("");
    if(!canSeeFinance){$("paymentAccessNote").textContent="Accesul la încasări este limitat de permisiunile contului.";$("paymentRows").innerHTML='<tr><td colspan="5" class="empty">Nu ai permisiunea de vizualizare a încasărilor.</td></tr>'}
    if(canSeeFinance&&contractValue===null&&quotes.length){const ids=quotes.map(q=>q.id);const {data:items,error:itemsError}=await db.from("quotation_items").select("quotation_id,quantity,unit_price,line_total,discount_percent").in("quotation_id",ids);if(!itemsError&&items){const current=quotes.find(q=>q.is_current)||quotes[0];contractValue=items.filter(x=>x.quotation_id===current.id).reduce((sum,x)=>sum+Number(x.line_total??Number(x.quantity)*Number(x.unit_price)*(1-Number(x.discount_percent||0)/100)),0)}}
    renderStats();renderDocs();renderPayments();
   }
   function renderStats(){
    $("docCount").textContent=docs.length;
    $("paidTotal").textContent=canSeeFinance?money(payments.reduce((s,p)=>s+Number(p.amount||0),0)):"—";
    $("paymentCount").textContent=canSeeFinance?payments.length:"—";
    $("remainingTotal").textContent=canSeeFinance&&contractValue!==null?money(contractValue-payments.reduce((s,p)=>s+Number(p.amount||0),0)):"—";
    $("warrantyCount").textContent=warranties.length;
   }
   function renderDocs(){
    const query=$("docSearch").value.trim().toLocaleLowerCase("ro");
    const statusFilter=$("docStatusFilter").value;
    const dateFrom=$("docDateFrom").value,dateTo=$("docDateTo").value;
    const protocolCategories=["act_predare_primire","act_receptie","proces_verbal_receptie","protocol_receptie","receptie","proces_verbal_lucrari_ascunse","proces_verbal_faze_determinante"];
    const warrantyCategories=["garantie","garantie_materiale"];
    const clientText=[fullName(selectedClient),selectedClient?.client_code,selectedClient?.phone,selectedClient?.locality].filter(Boolean).join(" ");
    const projectText=[selectedProject?.project_code,selectedProject?.title,selectedProject?.address].filter(Boolean).join(" ");
    const documentRows=docs.map(d=>({kind:"document",id:d.id,category:d.category,title:labels[d.category]||d.category||"Document",file_name:d.file_name,number:d.document_number,date:d.document_date||d.created_at?.slice(0,10)||"",created_at:d.created_at,version:d.version,statusKey:d.verification_status||"uploaded",record:d}));
    const offerPdfRows=documentRows.filter(d=>d.category==="oferta_client");
    const linkedOfferPdfIds=new Set();
    const offerRows=quotes.map(q=>{
     const quotationVersion=Number(q.version||1),quotationCode=String(q.quotation_code||"").toLocaleLowerCase("ro");
     const pdf=offerPdfRows.find(d=>{
      if(linkedOfferPdfIds.has(d.id))return false;
      const metadata=d.record.metadata||{};
      const metadataVersion=metadata.quotation_version;
      if(metadata.quotation_id){
       return metadata.quotation_id===q.id&&(metadataVersion==null||Number(metadataVersion)===quotationVersion);
      }
      const filename=String(d.file_name||"").toLocaleLowerCase("ro");
      const exactBase=filename===quotationCode+"-oferta-client.pdf";
      const exactVersion=filename===quotationCode+"-v"+quotationVersion+"-oferta-client.pdf";
      return quotationVersion===1?(exactBase||exactVersion)&&Number(d.record.version||1)===1:exactVersion&&Number(d.record.version||quotationVersion)===quotationVersion;
     });
     if(pdf)linkedOfferPdfIds.add(pdf.id);
     return {kind:"offer",id:q.id,category:"oferta",title:q.title||"Ofertă acceptată",file_name:q.quotation_code,number:q.quotation_code,date:q.issue_date||pdf?.date||"",created_at:q.issue_date||pdf?.created_at||"",version:q.version,statusKey:"acceptata",record:q,pdfDocument:pdf?.record||null};
    });
    const unlinkedOfferDocs=offerPdfRows.filter(d=>!linkedOfferPdfIds.has(d.id));
    const warrantyRows=warranties.filter(w=>!docs.some(d=>warrantyCategories.includes(d.category)&&(d.metadata?.warranty_id===w.id||d.document_number===w.warranty_code||d.file_name===w.warranty_code+".pdf"))).map(w=>({kind:"warranty",id:w.id,category:"garantie",title:"Certificat de garanție",file_name:w.warranty_type==="materiale"?"Garanție materiale":"Garanție VALMEX",number:w.warranty_code,date:w.issued_at?.slice(0,10)||w.start_date||"",created_at:w.created_at||"",version:1,statusKey:(w.status==="activa"&&w.end_date&&w.end_date<new Date().toISOString().slice(0,10))?"expirata":w.status||"pregatire",record:w}));
    let rows=[...documentRows.filter(d=>d.category!=="oferta_client"),...offerRows,...unlinkedOfferDocs,...warrantyRows];
    if(docCategoryFilter==="offers")rows=[...offerRows,...unlinkedOfferDocs];
    else if(docCategoryFilter==="contracts")rows=rows.filter(x=>x.kind==="document"&&x.category==="contract");
    else if(docCategoryFilter==="financial")rows=rows.filter(x=>x.kind==="document"&&["factura_fiscala","dovada_plata","confirmare_avans","confirmare_plata"].includes(x.category));
    else if(docCategoryFilter==="warranties")rows=rows.filter(x=>(x.kind==="warranty")||(x.kind==="document"&&warrantyCategories.includes(x.category)));
    else if(docCategoryFilter==="protocols")rows=rows.filter(x=>x.kind==="document"&&protocolCategories.includes(x.category));
    else if(docCategoryFilter==="other")rows=rows.filter(x=>x.kind==="document"&&x.category!=="contract"&&x.category!=="oferta_client"&&!warrantyCategories.includes(x.category)&&!protocolCategories.includes(x.category));
    rows=rows.filter(x=>{
     const content=[x.title,x.file_name,x.number,x.category,x.record?.metadata?.issuer,x.record?.metadata?.notes,clientText,projectText].join(" ").toLocaleLowerCase("ro");
     if(query&&!content.includes(query))return false;
     if(statusFilter&&x.statusKey!==statusFilter)return false;
     if(dateFrom&&(!x.date||x.date<dateFrom))return false;
     if(dateTo&&(!x.date||x.date>dateTo))return false;
     return true;
    });
    const sortMode=$("docSortOrder").value||"date-desc";
    rows.sort((a,b)=>{
     if(sortMode.startsWith("name-")){const cmp=String(a.title||a.file_name||"").localeCompare(String(b.title||b.file_name||""),"ro",{sensitivity:"base"});return sortMode==="name-desc"?-cmp:cmp}
     const cmp=String(a.date||a.created_at||"").localeCompare(String(b.date||b.created_at||""));
     return sortMode==="date-asc"?cmp:-cmp;
    });
    const titleMap={all:"Toate documentele",offers:"Oferte acceptate",contracts:"Contracte",financial:"Documente financiare",warranties:"Certificate de garanție",protocols:"Procese-verbale",other:"Alte documente"};
    $("docListTitle").textContent=titleMap[docCategoryFilter]||titleMap.all;
    $("docListCount").textContent=rows.length+" înregistrări";
    const statusText=value=>({generated:"Generat",uploaded:"Încărcat",verified:"Verificat",acceptata:"Acceptată",activa:"Activă",expirata:"Expirată",pregatire:"În pregătire",anulata:"Anulată"})[value]||value||"—";
    const actionHtml=x=>{
     if(x.kind==="offer")return '<div class="doc-actions">'+(x.pdfDocument?'<button type="button" class="btn" data-open-doc="'+esc(x.pdfDocument.id)+'">Vezi PDF</button>':"")+'<button type="button" class="btn primary" data-use-quote="'+esc(x.id)+'">Folosește oferta</button></div>';
     if(x.kind==="warranty")return '<a class="btn" href="garantii.html?certificate='+encodeURIComponent(x.id)+'">Deschide / verifică PDF</a>';
     const d=x.record,verify=canManageDocs&&d.verification_status!=="verified"?'<button type="button" data-verify-doc="'+esc(d.id)+'">Verifică documentul</button>':"";
     return '<div class="doc-actions"><button type="button" class="btn primary" data-open-doc="'+esc(d.id)+'">Vizualizează</button><details class="doc-more"><summary aria-label="Mai multe acțiuni">•••</summary><div class="doc-menu"><button type="button" data-download-doc="'+esc(d.id)+'">Descarcă PDF</button><button type="button" data-print-doc="'+esc(d.id)+'">Imprimă</button>'+verify+'</div></details></div>';
    };
    const statusPill=x=>'<span class="status-pill">'+esc(statusText(x.statusKey))+'</span>';
    const rowsHtml=rows.map(x=>{
     const sub=x.kind==="document"?(x.record.metadata?.document_stage==="semnat_scanat"?"Semnat / scanat":"v"+Number(x.version||1)):x.kind==="offer"?"Versiunea "+Number(x.version||1):(x.record.warranty_type==="materiale"?"Materiale":"Lucrări")+" · "+dateRO(x.record.start_date)+" – "+dateRO(x.record.end_date);
     return '<tr><td><b>'+esc(x.title)+'</b><br><small class="muted">'+esc(x.file_name||"")+'</small></td><td>'+esc(x.number||"—")+'<br><small class="muted">'+esc(sub)+'</small></td><td>'+esc(fullName(selectedClient)||"—")+'<br><small class="muted">'+esc(selectedProject?.project_code||"")+' · '+esc(selectedProject?.title||"")+'</small></td><td>'+dateRO(x.date)+'</td><td>'+statusPill(x)+'</td><td>'+actionHtml(x)+'</td></tr>';
    }).join("");
    $("docRows").innerHTML=rowsHtml||'<tr><td colspan="6" class="empty">'+(selectedProject?"Nu există documente pentru filtrele selectate.":"Selectează un client și un proiect pentru a încărca dosarul.")+'</td></tr>';
    $("docCards").innerHTML=rows.map(x=>{
     const sub=x.kind==="document"?(x.record.metadata?.document_stage==="semnat_scanat"?"Semnat / scanat":"v"+Number(x.version||1)):x.kind==="offer"?"Versiunea "+Number(x.version||1):(x.record.warranty_type==="materiale"?"Materiale":"Lucrări")+" · "+dateRO(x.record.start_date)+" – "+dateRO(x.record.end_date);
     return '<article class="doc-card"><div class="doc-card-head"><div><div class="doc-card-title"><b>'+esc(x.title)+'</b></div><div class="doc-card-sub">'+esc(x.file_name||"")+' · '+esc(x.number||"—")+'</div></div>'+statusPill(x)+'</div><div class="doc-card-meta"><span><b>Client:</b> '+esc(fullName(selectedClient)||"—")+'</span><span><b>Data:</b> '+dateRO(x.date)+'</span><span><b>Proiect:</b> '+esc(selectedProject?.project_code||"—")+'</span><span><b>Detalii:</b> '+esc(sub)+'</span></div><div class="doc-card-actions">'+actionHtml(x)+'</div></article>';
    }).join("")||'<div class="empty">'+(selectedProject?"Nu există documente pentru filtrele selectate.":"Selectează un client și un proiect pentru a încărca dosarul.")+'</div>';
    const bind=host=>{
     host.querySelectorAll("[data-open-doc]").forEach(b=>b.addEventListener("click",()=>openDocument(b.dataset.openDoc)));
     host.querySelectorAll("[data-download-doc]").forEach(b=>b.addEventListener("click",()=>downloadDocument(b.dataset.downloadDoc)));
     host.querySelectorAll("[data-print-doc]").forEach(b=>b.addEventListener("click",()=>openDocument(b.dataset.printDoc,true)));
     host.querySelectorAll("[data-verify-doc]").forEach(b=>b.addEventListener("click",()=>verifyDocument(b.dataset.verifyDoc)));
     host.querySelectorAll("[data-use-quote]").forEach(b=>b.addEventListener("click",async()=>{switchView("generate");$("quoteSelect").value=b.dataset.useQuote;await selectQuote();}));
    };
    bind($("docRows"));bind($("docCards"));
   }
   async function downloadDocument(id){
    const d=docs.find(x=>x.id===id);if(!d)return;
    try{
     const {data,error}=await db.storage.from("valmex-clienti").download(d.storage_path);
     if(error||!data)throw error||Error("Fișierul lipsește din arhivă.");
     const url=URL.createObjectURL(data),a=document.createElement("a");a.href=url;a.download=d.file_name||"document-valmex.pdf";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(e){toast("Documentul nu poate fi descărcat: "+(e.message||String(e)))}
   }
   async function openDocument(id,forPrint=false){
    const d=docs.find(x=>x.id===id);if(!d)return;
    try{
     const {data,error}=await db.storage.from("valmex-clienti").download(d.storage_path);
     if(error||!data)throw error||Error("Fișierul lipsește din arhivă.");
     if(previewUrl)URL.revokeObjectURL(previewUrl);
     /* Supabase may return application/octet-stream; Android Chrome then shows only its generic PDF placeholder inside the iframe. Normalize the PDF MIME type before creating the object URL. */
     const isPdf=/\.pdf$/i.test(d.file_name||"")||["confirmare_avans","contract","deviz","garantie","nota_recalculare","act_predare_primire"].includes(d.category);
     const previewData=isPdf&&String(data.type||"").toLowerCase()!=="application/pdf"
      ?new Blob([data],{type:"application/pdf"}):data;
     previewDocumentRecord=d;previewBlob=previewData;previewUrl=URL.createObjectURL(previewData);
     $("docPreviewTitle").textContent=d.file_name||labels[d.category]||"Document VALMEX";
     $("docPreviewMeta").textContent=(labels[d.category]||d.category||"Document")+" · "+(d.document_number||"fără număr")+" · "+dateRO(d.document_date||d.created_at?.slice(0,10));
     const frame=$("docPreviewFrame");let frameReady=null;
     if(forPrint&&!(window.VALMEXScanner&&typeof window.VALMEXScanner.printPdf==="function"&&String(previewData.type||"").toLowerCase().includes("pdf"))){
      frameReady=new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;resolve()};frame.onload=finish;setTimeout(finish,1800)});
     }else frame.onload=null;
     frame.src=previewUrl;$("docPreviewModal").classList.add("show");
     if(forPrint){if(frameReady)await frameReady;await printPreviewDocument();}
    }catch(e){toast("Fișierul nu a putut fi deschis: "+(e.message||String(e)))}
   }
   function closeDocumentPreview(){
    $("docPreviewModal").classList.remove("show");$("docPreviewFrame").src="about:blank";
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl=null;previewBlob=null;previewDocumentRecord=null;
   }
   function downloadPreviewDocument(){
    if(!previewBlob||!previewDocumentRecord)return;
    const url=URL.createObjectURL(previewBlob),a=document.createElement("a");a.href=url;a.download=previewDocumentRecord.file_name||"document-valmex.pdf";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   }
   async function printPreviewDocument(){
    if(!previewBlob||!previewDocumentRecord){toast("Deschide mai întâi un document.");return}
    try{
     if(window.VALMEXScanner&&typeof window.VALMEXScanner.printPdf==="function"&&String(previewBlob.type||"").toLowerCase().includes("pdf")){
      const bytes=new Uint8Array(await previewBlob.arrayBuffer());let binary="";
      for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));
      window.VALMEXScanner.printPdf(btoa(binary),previewDocumentRecord.file_name||"Document VALMEX");return;
     }
     const frame=$("docPreviewFrame");if(frame.contentWindow){frame.contentWindow.focus();frame.contentWindow.print();}
     else toast("Previzualizarea nu este pregătită pentru imprimare.");
    }catch(e){toast("Imprimarea nu a putut fi pornită: "+(e.message||String(e)))}
   }
   function renderPayments(){
    if(!canSeeFinance)return;
    $("paymentRows").innerHTML=payments.length?payments.map(p=>{
     const doc=docs.find(d=>d.id===p.document_id);
     return '<tr><td>'+dateRO(p.payment_date)+'</td><td><b>'+money(p.amount)+'</b></td><td>'+esc(({transfer_bancar:"Transfer bancar",numerar:"Numerar",alta:"Altă metodă"})[p.method]||p.method||"Nespecificată")+'</td><td>'+ (doc?'<button class="btn" data-payment-doc="'+doc.id+'">'+esc(doc.file_name)+'</button>':esc(p.notes||"—"))+'</td><td>'+dateRO(p.created_at?.slice(0,10))+'</td></tr>';
    }).join(""):'<tr><td colspan="5" class="empty">Nu există încasări înregistrate.</td></tr>';
    root.querySelectorAll("[data-payment-doc]").forEach(b=>b.addEventListener("click",()=>openDocument(b.dataset.paymentDoc)));
   }
   function switchView(name){
    const result=$("documentFlowResult");if(result)result.hidden=true;
    if(host.classList.contains("document-generation-mode")&&name==="documents"&&workflowResultVisible){
     root.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
     if(result)result.hidden=false;return;
    }
    root.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
    root.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
   }
   function togglePaymentFields(){
    const show=$("docCategory").value==="confirmare_plata";
    root.querySelectorAll(".payment-field").forEach(x=>x.hidden=!show);
    $("paymentAmount").required=show;$("paymentDate").required=show;
    $("docFile").required=!show;
    $("uploadSubmit").textContent=show?"Înregistrează încasarea":"Salvează în dosarul proiectului";
   }
   async function cleanupFailedUpload(path,documentId){
    const failures=[];
    if(documentId){
     const {error}=await db.from("documents").delete().eq("id",documentId);
     if(error)failures.push("înregistrarea documentului nu a putut fi eliminată: "+error.message);
    }
    if(path){
     const {error}=await db.storage.from("valmex-clienti").remove([path]);
     if(error)failures.push("fișierul încărcat nu a putut fi eliminat din arhivă: "+error.message);
    }
    return failures;
   }
   async function saveUpload(e){
    e.preventDefault();const uploadButton=$("uploadSubmit");if(uploadButton.disabled)return;if(!selectedClient||!selectedProject){toast("Selectează clientul și proiectul.");return}
    if(selectedProject.client_id!==selectedClient.id){toast("Proiectul selectat nu aparține clientului curent. Selectează din nou clientul și proiectul.");return}
    const category=$("docCategory").value,file=$("docFile").files[0],isPayment=category==="confirmare_plata",isSignedContract=category==="contract"&&$("signedCopy").checked;
    if(isPayment&&!canManageFinance){toast("Contul nu are permisiunea de înregistrare a încasărilor.");return}
    if(!isPayment&&!canManageDocs){toast("Contul nu are permisiunea de administrare a documentelor.");return}
    if(isPayment&&file&&!canManageDocs){toast("Pentru atașarea fișierului este necesară permisiunea de administrare a documentelor.");return}
    if(!isPayment&&!file){toast("Selectează fișierul documentului.");return}
    if(isSignedContract&&!$("docNumber").value.trim()){toast("Introdu numărul contractului pentru a lega copia semnată de contractul corect.");return}
    if(file&&file.size>25*1024*1024){toast("Fișierul nu poate depăși 25 MB.");return}
    const amount=Number($("paymentAmount").value),paymentDate=$("paymentDate").value;
    if(isPayment&&(!Number.isFinite(amount)||amount<=0||!paymentDate)){toast("Introdu suma și data încasării.");return}
    const btn=$("uploadSubmit");btn.disabled=true;btn.textContent="Se salvează...";
    let path=null,documentId=null,signedContract=null,originalContractDocument=null,preserveUploadedFile=false;
    try{
     if(isSignedContract){
      const contractNumber=$("docNumber").value.trim();
      const {data,error}=await db.from("contracts").select("id,contract_code,status,document_id").eq("project_id",selectedProject.id).eq("contract_code",contractNumber).maybeSingle();
      if(error)throw error;
      if(!data)throw Error("Nu există un contract cu numărul "+contractNumber+" în acest proiect. Verifică numărul înainte de încărcare.");
      signedContract=data;
      if(data.document_id){
       originalContractDocument={id:data.document_id};
      }else{
       const {data:original,error:originalError}=await db.from("documents").select("id").eq("project_id",selectedProject.id).eq("category","contract").eq("document_number",contractNumber).order("created_at",{ascending:false}).limit(1).maybeSingle();
       if(originalError)throw originalError;
       originalContractDocument=original||null;
      }
     }
     if(file){
      const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
      path=selectedClient.id+"/"+selectedProject.id+"/documente/"+crypto.randomUUID()+"_"+safe;
      const {error}=await db.storage.from("valmex-clienti").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});if(error)throw error;
      const metadata={issuer:$("docIssuer").value.trim()||null,notes:$("docNotes").value.trim()||null,original_name:file.name,document_stage:isSignedContract?"semnat_scanat":"original"};
      const {data,error:de}=await db.from("documents").insert({client_id:selectedClient.id,project_id:selectedProject.id,file_name:file.name,storage_path:path,category,document_number:$("docNumber").value.trim()||null,document_date:$("docDate").value||null,version:isSignedContract?2:1,related_document_id:originalContractDocument?.id||null,metadata,verification_status:"uploaded",uploaded_by:profile.id}).select("id").single();
      if(de){
       const {data:recovered,error:recoveryError}=await db.from("documents").select("id").eq("storage_path",path).maybeSingle();
       if(recoveryError){preserveUploadedFile=true;throw Error(de.message+" · Nu s-a putut verifica dacă înregistrarea a fost creată. Fișierul a fost păstrat pentru a evita pierderea unui document.");}
       if(!recovered)throw de;
       documentId=recovered.id;
      }else documentId=data.id;
      if(isSignedContract){
       const signingDate=$("docDate").value||new Date().toISOString().slice(0,10);
       const {error:linkError}=await db.from("contracts").update({status:"semnat",document_id:documentId,signing_date:signingDate}).eq("id",signedContract.id);
       if(linkError){
        // Un răspuns de eroare poate apărea și după ce baza de date a aplicat actualizarea.
        // Verifică legătura înainte de a șterge PDF-ul încărcat.
        const {data:linkCheck,error:checkError}=await db.from("contracts").select("document_id,status,signing_date").eq("id",signedContract.id).maybeSingle();
        if(checkError){
         preserveUploadedFile=true;
         throw Error(linkError.message+" · Nu s-a putut verifica legătura contractului. PDF-ul a fost păstrat pentru a evita pierderea documentului; verifică arhiva înainte de o nouă încărcare.");
        }
        if(linkCheck?.document_id===documentId&&linkCheck.status==="semnat"){
         // Legătura a fost salvată; continuă fluxul ca succes chiar dacă răspunsul inițial a fost întrerupt.
        }else{
         const cleanup=await cleanupFailedUpload(path,documentId);documentId=null;path=null;
         throw Error(linkError.message+(cleanup.length?" · Curățarea automată nu a fost completă: "+cleanup.join("; "):" · Fișierul temporar a fost eliminat."));
        }
       }
      }
     }
     if(isPayment){
      const {error:pe}=await db.from("payments").insert({project_id:selectedProject.id,amount,payment_date:paymentDate,method:$("paymentMethod").value||null,notes:$("docNotes").value.trim()||null,document_id:documentId,recorded_by:profile.id});
      if(pe){const cleanup=await cleanupFailedUpload(path,documentId);documentId=null;path=null;throw Error(pe.message+(cleanup.length?" · Curățarea automată nu a fost completă: "+cleanup.join("; "):" · Fișierul temporar a fost eliminat."))}
     }
     const archivedDocumentId=documentId;
     $("uploadForm").reset();togglePaymentFields();
     if(archivedDocumentId)window.dispatchEvent(new CustomEvent("valmex:document-archived",{detail:{documentId:archivedDocumentId}}));
     toast(isPayment?"Încasarea a fost înregistrată și soldul proiectului a fost actualizat.":"Documentul a fost salvat și atașat fișei proiectului "+(selectedProject.project_code||"")+".");
     try{await loadProjectData();}catch(refreshError){toast("Datele au fost salvate, dar lista proiectului nu s-a putut reîmprospăta. Apasă Reîncarcă.");}
     if(archivedDocumentId){
      const archived=docs.find(d=>d.id===archivedDocumentId)||{id:archivedDocumentId,file_name:file?.name||null};
      const labelNumber=archived.document_number||archived.file_name||file?.name||"document";
      showWorkflowResult(archived,category,labelNumber,"Documentul "+labelNumber+" a fost salvat și atașat automat la dosarul proiectului.");
      switchView("documents");
      try{await openDocument(archivedDocumentId)}catch(openError){toast("Documentul este arhivat, dar previzualizarea nu s-a putut deschide.");}
     }else if(isPayment){
      showWorkflowResult(null,"confirmare_plata",money(amount),"Încasarea de "+money(amount)+" a fost înregistrată pentru proiectul selectat. Nu a fost atașat un fișier justificativ.");
      switchView("documents");
     }
    }catch(err){
     let cleanup=[];
     if(path&&!documentId&&!preserveUploadedFile)cleanup=await cleanupFailedUpload(path,null);
     toast("Nu s-a putut salva: "+(err.message||String(err))+(cleanup.length?" · "+cleanup.join("; "):""));
    }finally{btn.disabled=false;togglePaymentFields()}
   }
   async function downloadClientArchive(){
    if(!selectedClient){toast("Selectează clientul pentru a descărca dosarul.");return}
    if(!window.JSZip){toast("Modulul ZIP nu s-a încărcat. Reîncarcă pagina.");return}
    const btn=$("downloadClientArchive");btn.disabled=true;const old=btn.textContent;btn.textContent="Se pregătește arhiva...";
    try{
     const clientProjects=projects.filter(p=>p.client_id===selectedClient.id);
     if(!clientProjects.length)throw Error("Clientul nu are proiecte asociate.");
     const fetchAllPages=async buildQuery=>{
      const all=[];let from=0,pageSize=1000;
      while(true){
       const {data,error}=await buildQuery().range(from,from+pageSize-1);
       if(error)throw error;
       const page=data||[];all.push(...page);
       if(page.length<pageSize)break;
       from+=pageSize;
      }
      return all;
     };
     const rows=await fetchAllPages(()=>db.from("documents").select("id,project_id,file_name,storage_path,category,document_number,document_date,created_at").eq("client_id",selectedClient.id).order("created_at",{ascending:true}).order("id",{ascending:true}));
     let paymentRows=[];
     if(canSeeFinance){
      paymentRows=await fetchAllPages(()=>db.from("payments").select("id,project_id,amount,payment_date,method,notes,document_id,contract_id,created_at").in("project_id",clientProjects.map(p=>p.id)).order("payment_date",{ascending:true}).order("id",{ascending:true}));
     }
     if(!rows?.length&&!paymentRows.length)throw Error("Nu există documente sau încasări arhivate pentru acest client.");
     const zip=new JSZip(),root=zip.folder((selectedClient.client_code||"Client")+"_"+fullName(selectedClient).replace(/[^a-zA-Z0-9_-]+/g,"_"));
     const projectById=new Map(clientProjects.map(p=>[p.id,p]));
     let added=0,failed=[];
     for(const d of (rows||[])){
      const p=projectById.get(d.project_id);if(!p||!d.storage_path)continue;
      const folder=(p.project_code||p.id.slice(0,8))+"_"+String(p.title||"Proiect").replace(/[^a-zA-Z0-9_-]+/g,"_");
      try{
       const {data,error:downloadError}=await db.storage.from("valmex-clienti").download(d.storage_path);
       if(downloadError)throw downloadError;
       const base=String(d.file_name||d.document_number||"document").replace(/[\\/:*?"<>|]+/g,"_");
       const date=String(d.document_date||d.created_at||"").slice(0,10).replace(/[^0-9-]/g,"");
       const unique=(d.document_number?String(d.document_number).replace(/[^a-zA-Z0-9_-]/g,"_")+"_":"")+(date?date+"_":"")+String(d.id||"").slice(0,8);
       root.folder(folder).file(unique+"_"+base,data);
       added++;
      }catch(err){failed.push((d.file_name||d.id)+": "+(err.message||"eroare"))}
     }
     if(canSeeFinance&&paymentRows.length){
      const projectName=id=>{const p=projectById.get(id);return p?(p.project_code+" - "+p.title):id};
      const csvCell=value=>'"'+String(value??"").replace(/"/g,'""')+'"';
      const lines=[["Proiect","Data încasării","Suma (MDL)","Metoda","Observații","ID încasare","ID contract","ID document"].map(csvCell).join(";")];
      for(const payment of paymentRows){
       lines.push([projectName(payment.project_id),payment.payment_date,payment.amount,payment.method,payment.notes,payment.id,payment.contract_id,payment.document_id].map(csvCell).join(";"));
      }
      root.folder("Evidenta_incasarilor").file("INCASARI_CLIENT.csv","\uFEFF"+lines.join("\r\n"));
     }
     if(!added&&!paymentRows.length)throw Error("Nu s-au putut descărca fișierele arhivate.");
     if(failed.length)root.file("DOCUMENTE_NEDESCARCATE.txt","Unele fișiere nu au putut fi incluse:\n"+failed.join("\n"));
     const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});
     const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(selectedClient.client_code||"client")+"_dosar_complet.zip";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
     toast("Dosarul a fost pregătit: "+added+" documente"+(canSeeFinance?"; "+paymentRows.length+" încasări incluse":"")+(failed.length?"; "+failed.length+" fișiere nu au putut fi incluse.":""));
    }catch(err){toast("Dosarul nu a putut fi descărcat: "+(err.message||String(err)))}
    finally{btn.disabled=!selectedClient;btn.textContent=old}
   }
   async function reloadAll(){try{await loadClientsProjects();if(selectedClient){$("clientSelect").value=selectedClient.id;onClientChange();if(selectedProject){$("projectSelect").value=selectedProject.id;onProjectChange()}}toast("Datele au fost reîncărcate.")}catch(e){toast(e.message)}}
   async function selectQuote(){
    const id=$("quoteSelect").value;activeQuote=quotes.find(q=>q.id===id)||null;quoteItems=[];
    if(!activeQuote){$("quoteInfo").textContent="Selectează oferta acceptată.";return}
    const {data,error}=await db.from("quotation_items").select("name,description,quantity,unit,unit_price,discount_percent,line_total,position").eq("quotation_id",id).order("position");
    if(error){toast("Pozițiile ofertei nu au putut fi încărcate: "+error.message);return}
    quoteItems=data||[];
    $("quoteInfo").textContent=activeQuote.quotation_code+" · versiunea "+activeQuote.version+" · "+quoteItems.length+" poziții";
    if(pendingDocumentOperation&&quoteItems.length){
     const operation=pendingDocumentOperation;pendingDocumentOperation=null;
     const action={contract:"openContract",deviz:"makeEstimate",act_predare_primire:"openHandover"}[operation];
     requestAnimationFrame(()=>$(action)?.click());
    }
   }
   function documentNumber(prefix){const d=new Date();return "VMX-"+prefix+"-"+d.getFullYear()+"-"+String(d.getTime()).slice(-6)}
   function docShell(title,number,content,signature=true,documentDate=null){
    const printedDate=documentDate||new Date().toISOString().slice(0,10);
    return '<article style="box-sizing:border-box;width:794px;min-height:1123px;padding:38px;background:#fff;color:#202124;font:14px Arial,sans-serif">'+window.VALMEX_PDF_BRAND_HEADER()+'<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-top:8px"><h1 style="font-size:23px;line-height:1.2;margin:0">'+esc(title)+'</h1><div style="text-align:right;font-size:11px;white-space:nowrap">Nr. '+esc(number)+'<br>Data: '+dateRO(printedDate)+'</div></div>'+content+(signature?'<div style="display:grid;grid-template-columns:1fr 1fr;gap:60px;margin-top:90px;font-size:12px"><div style="border-top:1px solid #333;padding-top:9px">Beneficiar<br>Nume, semnătură și data</div><div style="border-top:1px solid #333;padding-top:9px">VALMEX<br>Reprezentant autorizat, semnătură și ștampilă</div></div>':"")+'<footer style="border-top:1px solid #ddd;margin-top:55px;padding-top:10px;font-size:10px;color:#777;display:flex;justify-content:space-between"><span>VALMEX.md</span><span>'+esc(selectedProject.project_code)+'</span></footer></article>';
   }
   function effectiveUnitPrice(x){const q=Number(x.quantity||0),t=Number(x.line_total??(q*Number(x.unit_price||0)*(1-Number(x.discount_percent||0)/100)));return q>0?t/q:Number(x.unit_price||0)}
   function quoteLinesHtml(items){
    return '<table style="width:100%;border-collapse:collapse;margin-top:20px;font-size:11px"><thead><tr style="background:#f2f3f5"><th style="padding:10px;text-align:left">Lucrare</th><th style="padding:10px;text-align:right">Cant.</th><th style="padding:10px;text-align:left">UM</th><th style="padding:10px;text-align:right">Preț unitar</th><th style="padding:10px;text-align:right">Total</th></tr></thead><tbody>'+items.map(x=>'<tr><td style="padding:9px;border-bottom:1px solid #eee">'+esc(x.name)+(x.description?'<br><small style="color:#777">'+esc(x.description)+'</small>':"")+'</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">'+Number(x.quantity).toLocaleString("ro-MD")+'</td><td style="padding:9px;border-bottom:1px solid #eee">'+esc(x.unit)+'</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">'+money(effectiveUnitPrice(x))+'</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">'+money(x.line_total??Number(x.quantity)*Number(x.unit_price))+'</td></tr>').join("")+'</tbody></table>';
   }
   function projectInfoHtml(){return '<div style="margin-top:25px;padding:14px;background:#f7f7f8;border-radius:8px;line-height:1.7;font-size:12px"><b>Beneficiar:</b> '+esc(fullName(selectedClient))+'<br><b>Telefon:</b> '+esc(selectedClient.phone)+'<br><b>Cod client:</b> '+esc(selectedClient.client_code)+'<br><b>Obiect:</b> '+esc(selectedProject.title)+'<br><b>Adresa:</b> '+esc(selectedProject.address||selectedClient.address||"—")+'<br><b>Cod proiect:</b> '+esc(selectedProject.project_code)+'<br><b>Tip proiect:</b> '+esc(selectedProject.work_type||"Acoperiș")+'</div>'}
   function showWorkflowResult(saved,category,number,message){
    if(!host.classList.contains("document-generation-mode"))return;
    lastGeneratedDocument=saved||null;workflowResultVisible=true;
    const box=$("documentFlowResult");if(!box)return;
    $("documentFlowResultTitle").textContent=labels[category]||"Document VALMEX";
    $("documentFlowResultMessage").textContent=message||("Documentul "+number+" a fost generat și atașat automat la dosarul proiectului.");
    $("documentFlowResultClient").textContent=fullName(selectedClient)+" · "+(selectedClient.client_code||"");
    $("documentFlowResultProject").textContent=(selectedProject.project_code||"")+" · "+(selectedProject.title||"");
    $("flowResultOpen").hidden=!saved?.id;
    box.hidden=false;
   }
   async function archiveGeneratedPdf(category,number,blob,extra={}){
    if(!selectedClient||!selectedProject||selectedProject.client_id!==selectedClient.id)throw Error("Clientul și proiectul selectate nu corespund. Reselectează proiectul înainte de arhivarea PDF-ului.");
    const filename=number+".pdf",path=selectedClient.id+"/"+selectedProject.id+"/documente/"+number+".pdf";
    const {data:existing,error:existingError}=await db.from("documents").select("id,client_id,project_id,file_name,storage_path,category,document_number,document_date,version,metadata,verification_status,created_at,uploaded_by").eq("project_id",selectedProject.id).eq("category",category).eq("document_number",number).limit(1).maybeSingle();
    if(existingError)throw existingError;
    if(existing){
     const existingPath=existing.storage_path||path;
     const {error:repairUploadError}=await db.storage.from("valmex-clienti").upload(existingPath,blob,{contentType:"application/pdf",upsert:true});
     if(repairUploadError)throw Error("Documentul există în registru, dar PDF-ul nu a putut fi reparat în arhivă: "+repairUploadError.message);
     const {data:verifiedBlob,error:verifyError}=await db.storage.from("valmex-clienti").download(existingPath);
     if(verifyError||!verifiedBlob||verifiedBlob.size<1500)throw Error("PDF-ul a fost reîncărcat, dar verificarea arhivei a eșuat: "+(verifyError?.message||"fișier incomplet"));
     const mergedMetadata={...(existing.metadata||{}),...extra};
     const {data:updated,error:updateError}=await db.from("documents").update({metadata:mergedMetadata,verification_status:"generated"}).eq("id",existing.id).select("id,client_id,project_id,file_name,storage_path,category,document_number,document_date,version,metadata,verification_status,created_at,uploaded_by").single();
     if(updateError)throw updateError;
     const cachedIndex=docs.findIndex(d=>d.id===existing.id);
     if(cachedIndex>=0)docs[cachedIndex]=updated;else docs.unshift(updated);
     renderStats();renderDocs();showWorkflowResult(updated,category,number);
     return updated;
    }
    const {error:up}=await db.storage.from("valmex-clienti").upload(path,blob,{contentType:"application/pdf",upsert:false});if(up)throw up;
    const previous=docs.filter(d=>d.project_id===selectedProject.id&&d.category===category).sort((a,b)=>Number(b.version||1)-Number(a.version||1))[0]||null;
    const version=previous?Number(previous.version||1)+1:1;
    const payload={client_id:selectedClient.id,project_id:selectedProject.id,file_name:filename,storage_path:path,category,document_number:number,document_date:new Date().toISOString().slice(0,10),version,related_document_id:previous?.id||null,metadata:{...extra,previous_document_id:previous?.id||null},verification_status:"generated",uploaded_by:profile.id};
    const {data,error}=await db.from("documents").insert(payload).select("id").single();
    let savedId=data?.id;
    if(error){
     const {data:recheck,error:checkError}=await db.from("documents").select("id").eq("project_id",selectedProject.id).eq("category",category).eq("document_number",number).limit(1).maybeSingle();
     if(checkError||!recheck){
      const {error:cleanupError}=await db.storage.from("valmex-clienti").remove([path]);
      if(cleanupError)throw Error(error.message+" · Fișierul PDF a rămas în arhivă fără înregistrare: "+path+" · Curățarea a eșuat: "+cleanupError.message);
      throw error;
     }
     savedId=recheck.id;
    }
    const saved={...payload,id:savedId,created_at:new Date().toISOString()};
    docs.unshift(saved);renderStats();renderDocs();showWorkflowResult(saved,category,number);return saved;
   }
   function addValmexPdfIcon(html){
    if(/data-valmex-pdf-brand/.test(html))return html;
    return window.VALMEX_PDF_BRAND_HEADER()+html;
   }
   function createPdfRenderSurface(markup,message="Se pregătește documentul PDF…"){
    const holder=document.createElement("div");
    holder.style.cssText="position:fixed;left:0;top:0;width:794px;max-width:794px;margin:0;padding:0;background:#fff;color:#202124;z-index:2147483646;pointer-events:none;overflow:visible";
    holder.innerHTML='<div data-valmex-pdf-render-root="1" style="box-sizing:border-box;width:794px;max-width:794px;margin:0 auto;padding:0;background:#fff;color:#202124">'+markup+'</div>';
    const cover=document.createElement("div");
    cover.style.cssText="position:fixed;inset:0;z-index:2147483647;background:rgba(255,255,255,.98);display:flex;align-items:center;justify-content:center;padding:20px;font:600 14px Arial,sans-serif;color:#202124";
    cover.textContent=message;
    document.body.appendChild(holder);document.body.appendChild(cover);
    return {holder,cover,remove(){cover.remove();holder.remove()}};
   }
   function pdfCanvasHasContent(canvas){
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if(!ctx)return false;
    const {width,height}=canvas;
    const data=ctx.getImageData(0,0,width,height).data;
    for(let y=0;y<height;y+=12){
     for(let x=0;x<width;x+=12){
      const i=(y*width+x)*4;
      if(data[i+3]>0&&(data[i]<242||data[i+1]<242||data[i+2]<242))return true;
     }
    }
    return false;
   }
   async function makePdf(html,category,number,extra={},prepare=null){
    if(pdfGenerationInProgress)throw Error("Un alt document PDF se generează deja. Așteaptă finalizarea acestuia.");
    if(!window.html2canvas||!window.jspdf?.jsPDF)throw Error("Componentele de randare PDF nu s-au încărcat. Reîncarcă modulul Documente.");
    if(typeof window.VALMEX_PDF_DRAW_PAGE_CHROME!=="function"||typeof window.VALMEX_PDF_SPLIT_CANVAS!=="function")throw Error("Standardul comun de paginare VALMEX nu s-a încărcat. Reîncarcă modulul Documente.");
    pdfGenerationInProgress=true;
    const surface=createPdfRenderSurface(addValmexPdfIcon(html));
    const {holder}=surface;
    try{
     if(typeof prepare==="function")await prepare(holder);
     await window.VALMEX_PDF_WAIT_FOR_IMAGES(holder);
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const target=holder.firstElementChild;
     if(!target)throw Error("Conținutul documentului lipsește.");
     if(typeof window.VALMEX_PDF_APPLY_STANDARD==="function")window.VALMEX_PDF_APPLY_STANDARD(target);
     const hasFixedLanguagePages=target.querySelectorAll(".warranty-page").length>0;
     if(!hasFixedLanguagePages){
      target.classList.add("pdf-sheet");
      target.querySelectorAll("[data-valmex-pdf-brand],footer").forEach(node=>node.remove());
      target.querySelectorAll("article").forEach(article=>{
       article.style.minHeight="0";article.style.height="auto";article.style.maxHeight="none";article.style.paddingTop="0";article.style.overflow="visible";
      });
      target.style.minHeight="0";target.style.height="auto";target.style.maxHeight="none";target.style.overflow="visible";
      const bodyLimit=Math.round(1123*252/297);
      if(target.scrollHeight>bodyLimit&&target.scrollHeight<bodyLimit*1.12&&typeof window.VALMEX_PDF_COMPACT_CONTENT==="function"){
       window.VALMEX_PDF_COMPACT_CONTENT(target,bodyLimit);
      }
     }
     const targetHeight=Math.max(80,Math.ceil(target.scrollHeight||target.getBoundingClientRect().height||80));
     const canvas=await window.html2canvas(target,{scale:2,useCORS:true,allowTaint:false,backgroundColor:"#fff",logging:false,width:794,height:targetHeight,windowWidth:794,windowHeight:targetHeight,scrollX:0,scrollY:0,imageTimeout:15000});
     if(!canvas||!canvas.width||!canvas.height)throw Error("Conținutul documentului nu a putut fi randat.");
     if(!pdfCanvasHasContent(canvas))throw Error("Randarea a produs o pagină albă. Documentul nu a fost arhivat.");
     const JsPDF=window.jspdf.jsPDF,pdf=new JsPDF({unit:"mm",format:"a4",orientation:"portrait",compress:false});
     let pageParts=[];
     if(hasFixedLanguagePages){
      const pagePixelHeight=Math.max(1,Math.ceil(canvas.width*297/210));
      for(let start=0;start<canvas.height-2;start+=pagePixelHeight){
       const height=Math.min(pagePixelHeight,canvas.height-start);
       const slice=document.createElement("canvas");slice.width=canvas.width;slice.height=height;
       slice.getContext("2d").drawImage(canvas,0,start,canvas.width,height,0,0,canvas.width,height);
       if(pdfCanvasHasContent(slice))pageParts.push({canvas:slice,chrome:false});
       else{slice.width=1;slice.height=1;}
      }
     }else{
      pageParts=window.VALMEX_PDF_SPLIT_CANVAS(canvas,target,252).map(slice=>({canvas:slice,chrome:true})).filter(part=>{
       const visible=pdfCanvasHasContent(part.canvas);if(!visible){part.canvas.width=1;part.canvas.height=1;}return visible;
      });
     }
     canvas.width=1;canvas.height=1;
     if(!pageParts.length)throw Error("Documentul nu conține pagini care pot fi arhivate.");
     const pageCount=pageParts.length;
     pageParts.forEach((part,index)=>{
      if(index>0)pdf.addPage("a4","portrait");
      const pageCanvas=part.canvas;
      if(part.chrome)window.VALMEX_PDF_DRAW_PAGE_CHROME(pdf,index+1,pageCount);
      const renderedHeight=pageCanvas.height*210/pageCanvas.width;
      pdf.addImage(pageCanvas.toDataURL("image/jpeg",.98),"JPEG",0,part.chrome?33:0,210,Math.min(part.chrome?252:297,renderedHeight),undefined,"FAST");
      pageCanvas.width=1;pageCanvas.height=1;
     });
     if(pdf.internal.getNumberOfPages()!==pageCount)throw Error("Numărul paginilor PDF nu corespunde randării.");
     const blob=pdf.output("blob");
     if(!blob||blob.size<1500)throw Error("PDF-ul generat este incomplet.");
     const saved=await archiveGeneratedPdf(category,number,blob,extra);
     toast((labels[category]||"Documentul")+" "+number+" a fost generat și atașat automat la proiectul "+(selectedProject.project_code||"")+".");
     switchView("documents");if(saved?.id)await openDocument(saved.id);
     return saved;
    }finally{surface.remove();pdfGenerationInProgress=false}
   }
   async function generateAdvanceConfirmation(){
    if(!canManageDocs||!selectedClient||!selectedProject){toast("Verifică permisiunile și selectarea clientului/proiectului.");return}
    if(!window.jspdf?.jsPDF)throw Error("Biblioteca jsPDF nu este disponibilă. Reîncarcă modulul Documente.");
    const number=documentNumber("AV"),date=new Date().toISOString().slice(0,10);
    const btn=root.querySelector('[data-operation="avans"]');if(btn)btn.disabled=true;
    try{
     const JsPDF=window.jspdf.jsPDF,pdf=new JsPDF({unit:"mm",format:"a4",orientation:"portrait",compress:true});
     const pageW=210,left=10,right=200,ink=[32,36,42],muted=[105,105,105],red=[227,6,19],line=[220,220,220];
     const safe=v=>String(v??"—").replace(/\s+/g," ").trim()||"—";
     const client=safe(fullName(selectedClient)),phone=safe(selectedClient.phone),locality=safe(selectedClient.locality||selectedClient.address),project=safe(selectedProject.title||"Lucrări VALMEX"),address=safe(selectedProject.address||selectedClient.address||selectedClient.locality);
     const drawPage=copyNo=>{
      pdf.setFillColor(255,255,255);pdf.rect(0,0,pageW,297,"F");
      pdf.setDrawColor(...red);pdf.setLineWidth(.8);pdf.line(left,29,right,29);
      if(window.VALMEX_PDF_ICON_DATA){try{pdf.addImage(window.VALMEX_PDF_ICON_DATA,"PNG",left,10,14,14)}catch(e){console.warn("Iconul PDF VALMEX nu a putut fi inserat:",e)}}
      pdf.setTextColor(...ink);pdf.setFont("helvetica","bold");pdf.setFontSize(17);pdf.text("VALMEX",left+17,18);
      pdf.setTextColor(...red);pdf.setFontSize(7.5);pdf.text("ACOPERIȘURI · FAȚADE · LUCRĂRI EXTERIOARE",left+17,23);
      pdf.setTextColor(...muted);pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.text("valmex.md",right,12,{align:"right"});pdf.text("+373 780 26212",right,17,{align:"right"});pdf.text("Valmex.md@gmail.com",right,22,{align:"right"});
      pdf.setTextColor(...ink);pdf.setFont("helvetica","bold");pdf.setFontSize(15);
      pdf.text("CONFIRMARE DE ÎNCASARE A AVANSULUI",left,43,{maxWidth:128});
      pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.text("Nr. "+number,right,39,{align:"right"});pdf.text("Data: "+dateRO(date),right,44,{align:"right"});pdf.text("Exemplarul "+copyNo+"/2",right,49,{align:"right"});
      pdf.setFontSize(10);pdf.text("Se confirmă primirea avansului de la următorul beneficiar:",left,63);
      const box=(y,label,value)=>{
       pdf.setDrawColor(...line);pdf.setLineWidth(.25);pdf.roundedRect(left,y,190,13,1.5,1.5,"S");
       pdf.setFont("helvetica","bold");pdf.setFontSize(9);pdf.setTextColor(...muted);pdf.text(label,left+4,y+5);
       pdf.setFont("helvetica","normal");pdf.setTextColor(...ink);pdf.text(pdf.splitTextToSize(value,116).slice(0,2),left+59,y+5);
      };
      box(70,"Beneficiar:",client);box(85,"Telefon:",phone);box(100,"Localitatea:",locality);box(115,"Obiect / proiect:",project);box(130,"Adresa lucrării:",address);
      pdf.setFont("helvetica","normal");pdf.setFontSize(9.5);pdf.setTextColor(...ink);
      pdf.text(pdf.splitTextToSize("Avans pentru rezervarea și executarea lucrărilor menționate mai sus, în baza înțelegerii dintre părți.",178),left,157);
      pdf.setDrawColor(150,150,150);pdf.setLineWidth(.45);pdf.roundedRect(left,171,190,25,2,2,"S");
      pdf.setFont("helvetica","bold");pdf.setFontSize(12);pdf.text("Suma primită: __________________________________ lei",left+5,182);
      pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(...muted);pdf.text("Suma se completează manual, la momentul încasării.",left+5,190);
      pdf.setTextColor(...ink);pdf.setFontSize(9);pdf.text("Modalitatea de plată:     [  ] Numerar       [  ] Transfer bancar",left,210);
      pdf.text("Mențiuni: ______________________________________________________________",left,223);
      pdf.text("________________________________________________________________________",left,232);
      pdf.setFont("helvetica","bold");pdf.setFontSize(9);pdf.text("BENEFICIAR",left,251);pdf.text("PRESTATOR",112,251);
      pdf.setDrawColor(70,70,70);pdf.setLineWidth(.25);pdf.line(left,273,88,273);pdf.line(112,273,right,273);
      pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(...muted);pdf.text("Nume și semnătură",left,278);pdf.text("Dionisie Ciumac · semnătură",112,278);
      pdf.setDrawColor(...line);pdf.roundedRect(163,238,37,37,18,18,"S");pdf.setFontSize(7);pdf.text(["LOC PENTRU","ȘTAMPILĂ","Î.I. CIUMAC DIONISIE"],181.5,253,{align:"center"});
      pdf.setDrawColor(...line);pdf.line(left,286,right,286);pdf.setFontSize(7);pdf.text("VALMEX.MD · Î.I. Ciumac Dionisie",left,291);pdf.text(safe(selectedProject.project_code)+" · "+copyNo+"/2",right,291,{align:"right"});
     };
     drawPage(1);pdf.addPage("a4","portrait");drawPage(2);
     if(pdf.internal.getNumberOfPages()!==2)throw Error("Confirmarea trebuie să conțină exact două pagini A4.");
     const blob=pdf.output("blob");
     if(!blob||blob.size<2500)throw Error("PDF-ul generat este incomplet.");
     const header=new Uint8Array(await blob.slice(0,5).arrayBuffer());
     if(String.fromCharCode(...header)!=="%PDF-")throw Error("Fișierul rezultat nu este un PDF valid.");
     const pdfBytes=new Uint8Array(await blob.arrayBuffer());
     const pdfText=new TextDecoder("latin1").decode(pdfBytes);
     if(!pdfText.includes("/Type /Page")||!pdfText.includes("CONFIRMARE")||!pdfText.includes("Beneficiar:"))throw Error("PDF-ul nu conține textul confirmării; nu a fost arhivat.");
     const saved=await archiveGeneratedPdf("confirmare_avans",number,blob,{copy_count:2,client_id:selectedClient.id,project_id:selectedProject.id,amount_handwritten:true,issuer:"Î.I. Ciumac Dionisie",renderer:"jspdf-vector",page_count:2});
     toast("Confirmarea avansului "+number+" a fost generată și atașată automat la proiectul "+(selectedProject.project_code||"")+".");switchView("documents");if(saved?.id)await openDocument(saved.id);
    }catch(e){console.error(e);toast("Nu s-a putut genera confirmarea avansului: "+(e.message||String(e)))}
    finally{if(btn)btn.disabled=false}
   }

   function closeNoteEditor(){$("noteModal").classList.remove("show")}
   function addNoteRow(item={}){
    const row=document.createElement("div");row.className="note-row";
    const sign=item.sign==="-"?"-":"+";
    row.innerHTML='<div class="field"><label>Operație</label><select class="note-sign"><option value="+" '+(sign==="+"?"selected":"")+'>＋ Plus</option><option value="-" '+(sign==="-"?"selected":"")+' >− Minus</option></select></div>'+
     '<div class="field note-title"><label>Titlu poziție *</label><input class="note-item-title" maxlength="180" required placeholder="Ex. Material / lucrare" value="'+esc(item.title||"")+'"></div>'+
     '<div class="field"><label>Cantitate</label><input class="note-qty" type="number" min="0" step="0.001" value="'+(Number.isFinite(Number(item.quantity))?Number(item.quantity):1)+'"></div>'+
     '<div class="field"><label>Preț unitar (MDL)</label><input class="note-price" type="number" min="0" step="0.01" value="'+(Number.isFinite(Number(item.unit_price))?Number(item.unit_price):0)+'"></div>'+
     '<button class="note-remove" type="button" data-remove-note-row aria-label="Șterge poziția">×</button>'+
     '<div class="field note-description"><label>Descriere</label><input class="note-item-description" maxlength="500" placeholder="Detalii poziție" value="'+esc(item.description||"")+'"></div>'+
     '<div class="note-line-total">Total poziție: 0,00 MDL</div>';
    $("noteRows").appendChild(row);updateNoteTotals();
   }
   function collectNoteRows(){
    return [...$("noteRows").querySelectorAll(".note-row")].map(row=>{
     const sign=row.querySelector(".note-sign").value==="-"?"-":"+";
     const quantity=Number(row.querySelector(".note-qty").value||0),unitPrice=Number(row.querySelector(".note-price").value||0);
     return {sign,title:row.querySelector(".note-item-title").value.trim(),description:row.querySelector(".note-item-description").value.trim(),quantity,unit_price:unitPrice,line_total:quantity*unitPrice* (sign==="-"?-1:1)};
    });
   }
   function updateNoteTotals(){
    const rows=collectNoteRows();let lines=0;
    [...$("noteRows").querySelectorAll(".note-row")].forEach((row,i)=>{
     const value=rows[i]?.line_total||0;lines+=value;
     row.querySelector(".note-line-total").textContent="Total poziție: "+(value<0?"−":"")+money(Math.abs(value));
    });
    const delivery=Math.max(0,Number($("noteDeliveryPrice").value)||0);
    $("noteLinesTotal").textContent=(lines<0?"−":"")+money(Math.abs(lines));
    $("noteDeliveryTotal").textContent=money(delivery);
    $("noteGrandTotal").textContent=(lines+delivery<0?"−":"")+money(Math.abs(lines+delivery));
   }
   function openNoteEditor(){
    if(!canManageDocs||!selectedClient||!selectedProject||selectedProject.client_id!==selectedClient.id){toast("Selectează un client și proiect valid.");return}
    $("noteTitle").value="Recalculare ofertă";
    $("noteDescription").value="";$("noteDelivery").value="";$("noteDeliveryPrice").value="0";$("noteRows").innerHTML="";
    const previous=docs.filter(d=>d.category==="nota_recalculare").sort((a,b)=>Number(b.version||0)-Number(a.version||0))[0];
    const saved=previous?.metadata?.note_snapshot;
    if(saved&&Array.isArray(saved.items)&&saved.items.length){
     $("noteTitle").value=saved.title||"Recalculare ofertă";$("noteDescription").value=saved.description||"";
     $("noteDelivery").value=saved.delivery||"";$("noteDeliveryPrice").value=Number(saved.delivery_price||0);
     saved.items.forEach(addNoteRow);
     toast("Am încărcat pozițiile din ultima notiță arhivată. Modifică-le și generează o versiune nouă.");
    }else addNoteRow();
    updateNoteTotals();$("noteModal").classList.add("show");
   }
   async function generateNotePdf(e){
    e.preventDefault();
    if(!canManageDocs||!selectedClient||!selectedProject||selectedProject.client_id!==selectedClient.id){toast("Selectează un client și proiect valid.");return}
    const title=$("noteTitle").value.trim(),description=$("noteDescription").value.trim(),delivery=$("noteDelivery").value.trim();
    const deliveryPrice=Math.max(0,Number($("noteDeliveryPrice").value)||0),items=collectNoteRows();
    if(!title){toast("Completează titlul documentului.");return}
    if(!items.length||items.some(x=>!x.title||!Number.isFinite(x.quantity)||x.quantity<0||!Number.isFinite(x.unit_price)||x.unit_price<0)){toast("Verifică titlurile, cantitățile și prețurile pozițiilor.");return}
    const linesTotal=items.reduce((sum,x)=>sum+x.line_total,0),total=linesTotal+deliveryPrice;
    const previous=docs.filter(d=>d.category==="nota_recalculare").sort((a,b)=>Number(b.version||0)-Number(a.version||0))[0];
    const version=Number(previous?.version||0)+1,number=documentNumber("NOTA");
    const rows=items.map((x,i)=>'<tr><td style="padding:9px;border-bottom:1px solid #eee">'+(i+1)+'. '+esc(x.title)+(x.description?'<br><small style="color:#777">'+esc(x.description)+'</small>':"")+'</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">'+x.quantity.toLocaleString("ro-MD")+'</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">'+money(x.unit_price)+'</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">'+(x.sign==="-"?"−":"＋")+' '+money(Math.abs(x.line_total))+'</td></tr>').join("");
    const content=projectInfoHtml()+
     '<div style="margin-top:20px;padding:12px;background:#f7f7f8;border-radius:8px;font-size:12px"><b>Titlu:</b> '+esc(title)+'<br><b>Versiune:</b> '+version+(delivery?'<br><b>Livrare:</b> '+esc(delivery):"")+(description?'<br><b>Descriere:</b> '+esc(description):"")+'</div>'+
     '<table style="width:100%;border-collapse:collapse;margin-top:18px;font-size:11px"><thead><tr style="background:#f2f3f5"><th style="padding:10px;text-align:left">Poziție / descriere</th><th style="padding:10px;text-align:right">Cantitate</th><th style="padding:10px;text-align:right">Preț unitar</th><th style="padding:10px;text-align:right">Valoare (+ / −)</th></tr></thead><tbody>'+rows+'</tbody></table>'+
     '<div style="margin-top:18px;text-align:right;font-size:12px">Total poziții: <b>'+(linesTotal<0?"−":"")+money(Math.abs(linesTotal))+'</b><br>Livrare: <b>'+money(deliveryPrice)+'</b><div style="font-size:17px;margin-top:9px;border-top:2px solid #e30613;padding-top:10px"><b>TOTAL RECALCULAT: '+(total<0?"−":"")+money(Math.abs(total))+'</b></div></div>'+
     '<p style="margin-top:18px;font-size:10px;color:#777">Document de lucru pentru recalcularea ofertei. Pozițiile marcate cu minus se scad din total. Această notiță nu înlocuiește contractul sau devizul acceptat.</p>';
    const snapshot={title,description,delivery,delivery_price:deliveryPrice,items,total,lines_total:linesTotal,version};
    try{
     $("generateNotePdf").disabled=true;$("generateNotePdf").textContent="Se generează PDF...";
     await makePdf(docShell("NOTIȚĂ / RECALCULARE OFERTĂ",number,content), "nota_recalculare",number,{note_snapshot:snapshot,version,total,previous_note_id:previous?.id||null});
     closeNoteEditor();
    }catch(err){toast("Notița nu a putut fi generată: "+(err.message||String(err)))}
    finally{$("generateNotePdf").disabled=false;$("generateNotePdf").textContent="Generează PDF și arhivează"}
   }
   
   async function generateEstimate(){
    if(!canManageDocs){toast("Nu ai permisiunea de a genera devize.");return}
    if(!selectedProject||!activeQuote||!quoteItems.length){toast("Selectează proiectul și o ofertă acceptată cu poziții.");return}
    const number=documentNumber("DEV");
    const subtotal=quoteItems.reduce((s,x)=>s+Number(x.line_total??Number(x.quantity)*Number(x.unit_price)),0);
    const discountPercent=Number(activeQuote.discount_percent||0),discount=subtotal*discountPercent/100,total=subtotal-discount;
    const discountLine=discountPercent>0?'<div style="text-align:right;margin-top:8px;font-size:12px">Subtotal: '+money(subtotal)+'<br>Reducere ofertă ('+discountPercent.toLocaleString("ro-MD")+'%): −'+money(discount)+'</div>': '<div style="text-align:right;margin-top:8px;font-size:12px">Subtotal: '+money(subtotal)+'</div>';
    const content=projectInfoHtml()+'<p style="margin-top:25px;font-size:12px">Deviz aferent ofertei '+esc(activeQuote.quotation_code)+' · versiunea '+activeQuote.version+'</p>'+quoteLinesHtml(quoteItems)+discountLine+'<div style="text-align:right;margin-top:10px;font-size:15px;font-weight:bold">Total deviz: '+money(total)+'</div><p style="margin-top:20px;font-size:11px;color:#666">Pozițiile sunt preluate din oferta acceptată. Reducerea generală este aplicată asupra subtotalului. Prezentarea nu defalcă costurile interne de materiale și manoperă.</p>';
    try{
     await makePdf(docShell("DEVIZ DE LUCRĂRI",number,content), "deviz",number,{quotation_id:activeQuote.id,quotation_code:activeQuote.quotation_code,version:activeQuote.version,total});
    }catch(error){
     toast("Devizul "+number+" nu a putut fi generat sau atașat la proiect: "+(error.message||String(error)));
    }
   }
   async function openContract(){
    if(!selectedProject||!activeQuote||!quoteItems.length){toast("Selectează proiectul și oferta acceptată.");return}
    if(!canManageDocs){toast("Nu ai permisiunea de a genera contracte.");return}
    $("contractDate").value=new Date().toISOString().slice(0,10);
    $("contractStart").value=selectedProject.estimated_start||"";
    $("contractEnd").value=selectedProject.estimated_end||"";
    $("contractNotes").value="";
    $("contractObjectType").value="renovare";
    let savedSchedule=Array.isArray(activeQuote.payment_schedule)?activeQuote.payment_schedule:[];
    let draft=null;
    const {data:drafts,error:draftError}=await db.from("contracts").select("id,contract_code,status,document_id,quotation_id,contract_date,created_at,start_date,end_date,notes,object_type,payment_schedule").eq("project_id",selectedProject.id).eq("status","pregatire").is("document_id",null).eq("quotation_id",activeQuote.id).order("version",{ascending:false}).limit(1);
    if(draftError){toast("Nu s-a putut verifica un contract rămas în pregătire: "+draftError.message);return}
    draft=drafts?.[0]||null;
    if(draft){
     if(draft.contract_date||draft.created_at)$("contractDate").value=String(draft.contract_date||draft.created_at).slice(0,10);
     $("contractStart").value=draft.start_date||"";
     $("contractEnd").value=draft.end_date||"";
     $("contractNotes").value=draft.notes||"";
     $("contractObjectType").value=draft.object_type||"renovare";
     if(Array.isArray(draft.payment_schedule)&&draft.payment_schedule.length)savedSchedule=draft.payment_schedule;
    }
    if(!savedSchedule.length){toast("Graficul de achitare lipsește din ofertă. Deschide Oferte → Editează oferta, completează tranșele și salvează.");return}
    $("contractSchedule").innerHTML="";
    savedSchedule.forEach(x=>addScheduleRow(x.label,x.amount));
    $("contractSchedule").querySelectorAll("input").forEach(x=>x.disabled=true);
    $("addScheduleRow").hidden=true;
    updateScheduleSummary();
    $("contractModal").classList.add("show");
    if(draft)toast("A fost găsit contractul "+draft.contract_code+" rămas în pregătire. Datele salvate au fost restabilite; la generare se continuă aceeași versiune.");
   }
   function addScheduleRow(label="",amount=0){
    const row=document.createElement("div");row.className="formgrid schedule-row";row.style.marginBottom="8px";
    row.innerHTML='<div class="field"><label>Denumirea tranșei</label><input class="schedule-label" maxlength="100" value="'+esc(label)+'" required></div><div class="field"><label>Suma (MDL)</label><input class="schedule-amount" type="number" min="0" step="0.01" value="'+Number(amount||0)+'" required></div>';
    $("contractSchedule").appendChild(row);
    row.querySelectorAll("input").forEach(x=>x.addEventListener("input",updateScheduleSummary));
    updateScheduleSummary();
   }
   function updateScheduleSummary(){
    const rows=[...$("contractSchedule").querySelectorAll(".schedule-row")];
    const sum=rows.reduce((s,r)=>s+Number(r.querySelector(".schedule-amount").value||0),0);
    const subtotal=quoteItems.reduce((s,x)=>s+Number(x.line_total??Number(x.quantity)*effectiveUnitPrice(x)),0);
    const total=subtotal*(1-Number(activeQuote.discount_percent||0)/100);
    $("contractScheduleSummary").innerHTML='<span>Valoare contract: <b>'+money(total)+'</b></span><span>Total tranșe: <b>'+money(sum)+'</b></span><span>Diferență: <b style="color:'+(Math.abs(total-sum)<0.01?'#16803c':'#c62828')+'">'+money(total-sum)+'</b></span>';
   }
   async function generateContract(e){
    e.preventDefault();
    if(!canManageDocs){toast("Nu ai permisiunea de a genera contracte.");return}
    if(!selectedClient||!selectedProject||!activeQuote||!quoteItems.length)return;
    const date=$("contractDate").value,start=$("contractStart").value||null,end=$("contractEnd").value||null;
    if(!date){toast("Indică data contractului.");return}
    if(start&&end&&end<start){toast("Data finalizării nu poate preceda data începerii.");return}
    const schedule=[...$("contractSchedule").querySelectorAll(".schedule-row")].map(r=>({label:r.querySelector(".schedule-label").value.trim(),amount:Number(r.querySelector(".schedule-amount").value)}));
    if(!schedule.length||schedule.some(x=>!x.label||!Number.isFinite(x.amount)||x.amount<=0)){toast("Completează corect toate tranșele.");return}
    const subtotal=quoteItems.reduce((s,x)=>s+Number(x.line_total??Number(x.quantity)*effectiveUnitPrice(x)),0);
    const total=subtotal*(1-Number(activeQuote.discount_percent||0)/100);
    const scheduled=schedule.reduce((s,x)=>s+x.amount,0);
    if(Math.abs(total-scheduled)>0.01){toast("Totalul tranșelor trebuie să coincidă cu oferta acceptată.");return}
    const existing=await db.from("contracts").select("id,contract_code,version,status,document_id,quotation_id").eq("project_id",selectedProject.id).order("version",{ascending:false}).limit(1);
    if(existing.error){toast("Nu s-a putut verifica istoricul contractelor: "+existing.error.message);return}
    const latest=existing.data?.[0]||null;
    // Refolosește ultima versiune aflată în pregătire dacă PDF-ul nu a fost arhivat.
    const reuseDraft=!!(latest&&latest.status==="pregatire"&&!latest.document_id&&latest.quotation_id===activeQuote.id);
    const previous=reuseDraft?null:latest;
    const version=reuseDraft?Number(latest.version||1):(previous?Number(previous.version||1)+1:1);
    const projectCode=String(selectedProject.project_code||selectedProject.id.slice(0,8)).replace(/[^A-Za-z0-9]/g,"");
    const number=reuseDraft?latest.contract_code:("VMX-C-"+new Date(date+"T00:00:00").getFullYear()+"-"+projectCode+"-V"+version);
    const btn=$("contractSubmit");btn.disabled=true;btn.textContent="Se generează...";
    let contractId=null;
    try{
     const snapshot={quotation_id:activeQuote.id,quotation_code:activeQuote.quotation_code,quotation_version:activeQuote.version,quotation_title:activeQuote.title,discount_percent:Number(activeQuote.discount_percent||0),items:quoteItems.map(x=>({name:x.name,description:x.description,quantity:Number(x.quantity),unit:x.unit,unit_price:effectiveUnitPrice(x),line_total:Number(x.line_total??Number(x.quantity)*effectiveUnitPrice(x))})),total};
     const payload={contract_code:number,client_id:selectedClient.id,project_id:selectedProject.id,quotation_id:activeQuote.id,title:"Contract de antrepriză – "+selectedProject.title,contract_value:total,advance_amount:schedule[0]?.amount||0,initial_balance:total,payment_terms:schedule.map((x,i)=>(i+1)+". "+x.label+": "+money(x.amount)).join("\n"),warranty_terms:"Garanție VALMEX prestabilită: 5 ani de la recepția lucrărilor, în condițiile contractului și certificatului de garanție.",notes:$("contractNotes").value.trim()||null,status:"pregatire",created_by:profile.id,object_type:$("contractObjectType").value,version,parent_contract_id:previous?.id||null,quotation_snapshot:snapshot,payment_schedule:schedule,contract_date:date,signing_date:null,start_date:start,end_date:end};
     if(reuseDraft){
      const {error}=await db.from("contracts").update(payload).eq("id",latest.id);if(error)throw error;contractId=latest.id;
     }else{
      const {data,error}=await db.from("contracts").insert(payload).select("id").single();if(error)throw error;contractId=data.id;
     }
     const numberDoc=number;
     // Dacă PDF-ul a fost deja arhivat, dar legătura contractului nu s-a salvat, repară legătura fără reîncărcare.
     const archived=await db.from("documents").select("id").eq("project_id",selectedProject.id).eq("category","contract").eq("document_number",numberDoc).limit(1).maybeSingle();
     if(archived.error)throw archived.error;
     if(archived.data?.id){
      const {error:repairError}=await db.from("contracts").update({document_id:archived.data.id}).eq("id",contractId);
      if(repairError)throw repairError;
      showWorkflowResult(archived.data,"contract",numberDoc);
      $("contractModal").classList.remove("show");toast("Contractul "+numberDoc+" era deja arhivat și atașat proiectului. Legătura cu fișa contractului a fost restabilită.");await loadProjectData();switchView("documents");return;
     }
     const content=projectInfoHtml()+'<div style="margin-top:18px;font-size:12px;line-height:1.65"><b>ANTREPRENOR:</b> Î.I. „CIUMAC DIONISIE”, IDNO 1025606007520, sediul MD-5811, s. Bănești, r. Telenești, Republica Moldova, reprezentată de administrator Dionisie Ciumac.<br><b>BENEFICIAR:</b> '+esc(fullName(selectedClient))+'; IDNP/cod fiscal: [se completează la semnare]; telefon: '+esc(selectedClient.phone)+'; email: '+esc(selectedClient.email||"—")+'.</div><h3 style="font-size:14px;margin-top:20px">1. Obiectul contractului</h3><p style="font-size:12px">Antreprenorul se obligă să execute lucrările descrise în oferta acceptată și devizul aferent, conform pozițiilor, cantităților și condițiilor convenite de părți. Tipul intervenției: '+($("contractObjectType").value==="constructie_noua"?"construcție nouă":"renovare")+'. Oferta acceptată și devizul fac parte integrantă din contract.</p><h3 style="font-size:14px">2. Lucrările și prețul</h3>'+quoteLinesHtml(quoteItems)+'<p style="text-align:right;font-size:11px">Subtotal lucrări: '+money(subtotal)+'<br>Reducere ofertă ('+Number(activeQuote.discount_percent||0).toLocaleString("ro-MD")+'%): −'+money(subtotal-total)+'</p><p style="text-align:right;font-size:14px;font-weight:bold">Valoarea contractului: '+money(total)+'</p><h3 style="font-size:14px">3. Graficul de achitare</h3><table style="width:100%;border-collapse:collapse;font-size:12px"><tbody>'+schedule.map((x,i)=>'<tr><td style="padding:8px;border-bottom:1px solid #ddd">'+(i+1)+'. '+esc(x.label)+'</td><td style="padding:8px;text-align:right;border-bottom:1px solid #ddd">'+money(x.amount)+'</td></tr>').join("")+'</tbody></table><p style="font-size:11px;text-align:right"><b>Total: '+money(scheduled)+'</b></p><h3 style="font-size:14px">4. Termene</h3><p style="font-size:12px">Data contractului: '+dateRO(date)+'. Începerea estimată: '+dateRO(start)+'. Finalizarea estimată: '+dateRO(end)+'. Termenele pot fi ajustate prin acordul părților sau în cazurile prevăzute de lege.</p><h3 style="font-size:14px">5. Obligațiile Antreprenorului</h3><p style="font-size:12px">Să execute lucrările conform ofertei acceptate, devizului și cerințelor tehnice aplicabile; să informeze Beneficiarul despre neconformități și lucrări suplimentare; să predea lucrările și să remedieze defectele imputabile execuției, în condițiile legii și garanției.</p><h3 style="font-size:14px">6. Obligațiile Beneficiarului</h3><p style="font-size:12px">Să asigure accesul la obiect și condițiile convenite, să furnizeze informațiile necesare, să achite tranșele conform graficului și să participe la examinarea și recepția lucrărilor.</p><h3 style="font-size:14px">7. Modificări și lucrări suplimentare</h3><p style="font-size:12px">Modificările de materiale, cantități sau volum se aprobă în scris de ambele părți. Lucrările suplimentare se execută după convenirea prețului și termenului. Acestea nu se consideră incluse în prețul inițial dacă nu sunt prevăzute în ofertă sau deviz.</p><h3 style="font-size:14px">8. Predarea și recepția</h3><p style="font-size:12px">La finalizare, Antreprenorul notifică Beneficiarul. Predarea se consemnează prin act de predare-primire sau documentul de recepție aplicabil. Obiecțiile și defectele constatate se înscriu în act, cu termenul de remediere. Drepturile privind viciile ascunse se păstrează conform legii.</p><h3 style="font-size:14px">9. Garanția</h3><p style="font-size:12px">Pentru lucrările executate, VALMEX acordă o garanție de 5 ani de la data recepției, în limitele contractului, certificatului de garanție și legislației aplicabile. Garanțiile materialelor emise de producători/parteneri sunt distincte și se aplică potrivit certificatelor acestora. Defectele imputabile execuției și acoperite de garanție se examinează și se remediază conform legii.</p><h3 style="font-size:14px">10. Răspunderea și încetarea</h3><p style="font-size:12px">Părțile răspund pentru neexecutarea obligațiilor conform legislației Republicii Moldova. Contractul poate înceta prin executare, acordul părților sau în alte cazuri prevăzute de lege. La încetare se determină lucrările executate și obligațiile financiare rămase.</p><h3 style="font-size:14px">11. Litigii și dispoziții finale</h3><p style="font-size:12px">Părțile încearcă soluționarea amiabilă a divergențelor; în caz contrar, litigiile se soluționează de instanțele competente ale Republicii Moldova. Oferta acceptată, devizul și graficul de achitare fac parte integrantă din contract. Modificările se consemnează în scris.</p><h3 style="font-size:14px">Datele Antreprenorului</h3><p style="font-size:12px">Î.I. „CIUMAC DIONISIE” · IDNO 1025606007520<br>MD-5811, s. Bănești, r. Telenești, Republica Moldova<br>IBAN: MD56AG0000000022516921429<br>BC „Moldova-Agroindbank” S.A. · Cod bancar: 280101930<br>Valmex.md@gmail.com · +373 780 26212</p><p style="font-size:12px">Contractul se întocmește în două exemplare, câte unul pentru fiecare parte. Beneficiarul completează IDNP/codul fiscal și verifică datele înainte de semnare.</p>';
     const pdfHtml=docShell("CONTRACT DE ANTREPRIZĂ",numberDoc,content,true,date);
     const savedDoc=await makePdf(pdfHtml,"contract",numberDoc,{contract_id:contractId,quotation_id:activeQuote.id,version,contract_snapshot:snapshot,payment_schedule:schedule});
     const linked=savedDoc||docs.find(d=>d.document_number===numberDoc);
     if(linked){const {error:linkError}=await db.from("contracts").update({document_id:linked.id}).eq("id",contractId);if(linkError)toast("Contractul este arhivat, dar legătura cu fișa contractului nu s-a putut salva: "+linkError.message)}
     $("contractModal").classList.remove("show");toast("Contractul "+numberDoc+" a fost generat și atașat automat la proiectul "+(selectedProject.project_code||"")+".");await loadProjectData();switchView("documents");if(linked?.id)await openDocument(linked.id);
    }catch(err){toast("Contractul nu a putut fi finalizat: "+(err.message||String(err))+" · Înregistrarea contractului poate exista deja în baza de date.");}
    finally{btn.disabled=false;btn.textContent="Generează contract PDF"}
   }
   function openHandover(){
    if(!canManageDocs){toast("Nu ai permisiunea de a pregăti acte de predare-primire.");return}
    if(!activeQuote||!quoteItems.length){toast("Selectează mai întâi oferta acceptată.");return}
    $("handoverDate").value=new Date().toISOString().slice(0,10);
    $("handoverItems").innerHTML='<div class="tablewrap"><table><thead><tr><th>Lucrare</th><th>Cantitate ofertată</th><th>Cantitate predată</th><th>UM</th></tr></thead><tbody>'+quoteItems.map((x,i)=>'<tr><td>'+esc(x.name)+'</td><td>'+Number(x.quantity)+'</td><td><input style="width:110px;min-height:36px;padding:7px" type="number" min="0" max="'+Number(x.quantity)+'" step="0.01" value="'+Number(x.quantity)+'" data-actual-qty="'+i+'"></td><td>'+esc(x.unit)+'</td></tr>').join("")+'</tbody></table></div>';
    $("handoverModal").classList.add("show");
   }
   async function generateHandover(e){
    e.preventDefault();
    const form=e.currentTarget,btn=form.querySelector('button[type="submit"]');
    if(form.dataset.busy==="1")return;
    if(!canManageDocs){toast("Nu ai permisiunea de a genera acte de predare-primire.");return}
    if(!selectedClient||!selectedProject||selectedProject.client_id!==selectedClient.id||!activeQuote||!quoteItems.length){toast("Contextul clientului, proiectului sau ofertei nu este complet. Reîncarcă proiectul și selectează oferta acceptată.");return}
    const date=$("handoverDate").value;if(!date){toast("Indică data predării.");return}
    const actual=quoteItems.map((x,i)=>({...x,actual_quantity:Number(root.querySelector('[data-actual-qty="'+i+'"]')?.value)}));
    if(actual.some(x=>!Number.isFinite(x.actual_quantity)||x.actual_quantity<0||x.actual_quantity>Number(x.quantity))){toast("Verifică cantitățile predate. Nu pot depăși cantitățile din oferta acceptată.");return}
    const notes=$("handoverNotes").value.trim(),number=documentNumber("AP");
    const rows=actual.map(x=>({...x,quantity:x.actual_quantity,line_total:x.actual_quantity*effectiveUnitPrice(x),unit_price:effectiveUnitPrice(x)}));
    const total=rows.reduce((s,x)=>s+Number(x.line_total||0),0);
    const content=projectInfoHtml()+'<p style="margin-top:25px;font-size:12px">VALMEX predă, iar beneficiarul confirmă primirea lucrărilor de mai jos, în limitele cantităților consemnate.</p>'+quoteLinesHtml(rows)+'<div style="text-align:right;margin-top:18px;font-size:15px;font-weight:bold">Valoarea lucrărilor predate: '+money(total)+'</div><div style="margin-top:22px;padding:13px;background:#f7f7f8;border-radius:8px;font-size:12px"><b>Obiecții / observații:</b><br>'+esc(notes||"Nu au fost consemnate obiecții la momentul predării.")+'</div><p style="font-size:11px;margin-top:15px">Oferta de referință: '+esc(activeQuote.quotation_code)+' · Data predării: '+dateRO(date)+'</p>';
    form.dataset.busy="1";if(btn){btn.disabled=true;btn.textContent="Se generează PDF…"}
    try{
     await makePdf(docShell("ACT DE PREDARE-PRIMIRE A LUCRĂRILOR",number,content,true,date), "act_predare_primire",number,{quotation_id:activeQuote.id,quotation_code:activeQuote.quotation_code,version:activeQuote.version,acceptance_date:date,actual_items:actual.map(x=>({name:x.name,quantity:x.actual_quantity,unit:x.unit})),notes});
     $("handoverModal").classList.remove("show");
    }catch(err){console.error("VALMEX handover PDF error:",err);toast("Actul de predare-primire nu a putut fi generat sau arhivat: "+(err?.message||String(err))+". Datele formularului au fost păstrate; încearcă din nou după remedierea erorii.");}
    finally{form.dataset.busy="0";if(btn){btn.disabled=false;btn.textContent="Generează actul PDF"}}
   }
   await init();
   
   let destroyed=false;
   return {destroy(){
    if(destroyed)return;destroyed=true;
    try{if(previewUrl)URL.revokeObjectURL(previewUrl)}catch(_){}
    try{window.VALMEX_DOCUMENT_SCANNER_RESET?.()}catch(_){}
    host.classList.remove("document-generation-mode");
    root.replaceChildren();
   }};
  }
 };
})(window);
