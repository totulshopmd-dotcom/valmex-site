(function(){
  "use strict";
  const BRIDGE="http://127.0.0.1:17832";
  let pages=[],pdfUrl=null,scannerReady=false,scanInProgress=false,scanTimeout=null;
  const $=id=>(window.__VALMEX_DOCUMENT_CENTER_ROOT||document).querySelector(`[id="${id}"]`);
  const esc=s=>String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  function panel(){
    if($("vmxScannerPanel"))return;
    const file=$("docFile"); if(!file)return;
    const host=document.createElement("section");host.id="vmxScannerPanel";host.className="panel full";host.style.marginTop="12px";
    host.innerHTML='<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><strong>Scanare document</strong><div class="muted" style="font-size:12px;margin-top:4px">Scanează, verifică paginile, apoi generează previzualizarea PDF înainte de arhivare.</div></div><span id="vmxScannerStatus" class="muted" style="font-size:12px">Se verifică scannerul local…</span></div>'+
      '<div class="toolbar" style="margin-top:13px"><button type="button" class="btn primary" id="vmxScanHp">Scanează cu HP Smart Tank 520</button><select id="vmxDpi" aria-label="Rezoluție scanare" style="min-height:40px;border:1px solid #dfe2e6;border-radius:9px;padding:8px"><option value="150">150 DPI</option><option value="300" selected>300 DPI</option><option value="600">600 DPI</option></select></div>'+
      '<div id="vmxScanPages" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(135px,1fr));gap:10px;margin-top:12px"></div>'+
      '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn" id="vmxMakePdf" disabled>Previzualizează PDF</button><button type="button" class="btn" id="vmxClearPages" disabled>Șterge paginile</button></div>'+
      '<div id="vmxPdfPreview" style="display:none;margin-top:12px"><div class="muted" style="font-size:12px;margin-bottom:7px">Previzualizare PDF — documentul nu este încă salvat.</div><iframe title="Previzualizare PDF scanat" style="width:100%;height:480px;border:1px solid #dfe2e6;border-radius:9px;background:#f4f5f7"></iframe><div class="toolbar" style="justify-content:flex-end;margin-top:10px"><button type="button" class="btn primary" id="vmxSavePdf">Salvează documentul în dosarul proiectului</button></div></div>';
    file.closest(".field").insertAdjacentElement("afterend",host);
    $("vmxScanHp").onclick=scanHp;
    $("vmxMakePdf").onclick=makePdf;
    $("vmxClearPages").onclick=()=>{pages=[];hidePdf();render();};
    $("vmxSavePdf").onclick=savePdf;
    checkBridge();
  }
  function status(t){const el=$("vmxScannerStatus");if(el)el.textContent=t;}
  window.addEventListener("valmex:document-archived",function(){
    pages=[];hidePdf();render();
    const input=$("docFile");if(input)input.value="";
    status("Documentul scanat a fost arhivat. Scanarea este pregătită pentru un document nou.");
  });
  async function checkBridge(){
    if(window.VALMEXScanner&&typeof window.VALMEXScanner.scanPage==="function"){
      try{scannerReady=!!window.VALMEXScanner.isAvailable();status(scannerReady?"HP Smart Tank 520 conectată prin USB OTG.":"Conectează HP Smart Tank 520 prin USB OTG.");}
      catch{scannerReady=false;status("Interfața USB Android nu este disponibilă.");}
      return;
    }
    try{const r=await fetch(BRIDGE+"/health",{method:"GET",cache:"no-store"});if(!r.ok)throw Error("Serviciul nu răspunde");const d=await r.json();scannerReady=!!d.ok;status(scannerReady?(d.scannerCount?"Scanner detectat: "+d.scanners.map(x=>x.name).join(", "):"Aplicația este pornită; scannerul nu a fost detectat"):"Scanner indisponibil");}
    catch{scannerReady=false;status("Scanner Windows neconectat. Pornește VALMEX Scanner Bridge.");}
  }
  window.VALMEXScannerPageCallback=function(base64,dpi){
    if(!scanInProgress||!base64)return;
    scanInProgress=false;if(scanTimeout){clearTimeout(scanTimeout);scanTimeout=null;}
    pages.push({url:"data:image/jpeg;base64,"+base64,name:"HP Smart Tank 520 · "+dpi+" DPI",rotate:0});
    render();hidePdf();status("Pagina a fost scanată prin USB. Poți adăuga următoarea pagină.");
    const b=$("vmxScanHp");if(b){b.disabled=false;b.textContent="Scanează cu HP Smart Tank 520";}
  };
  window.VALMEXScannerStatusCallback=function(message){
    scanInProgress=false;if(scanTimeout){clearTimeout(scanTimeout);scanTimeout=null;}
    status(message||"Scanarea a fost întreruptă.");
    const b=$("vmxScanHp");if(b){b.disabled=false;b.textContent="Scanează cu HP Smart Tank 520";}
  };
  function finishScanTimeout(){
    scanInProgress=false;scanTimeout=null;
    status("Scanarea nu a răspuns în 120 de secunde. Verifică USB-ul și scannerul, apoi încearcă din nou.");
    const b=$("vmxScanHp");if(b){b.disabled=false;b.textContent="Scanează cu HP Smart Tank 520";}
  }
  async function scanHp(){
    if(scanInProgress)return;
    const b=$("vmxScanHp");b.disabled=true;b.textContent="Se scanează…";status("Scanare în curs. Așteaptă finalizarea pe HP Smart Tank 520.");
    scanInProgress=true;scanTimeout=setTimeout(finishScanTimeout,120000);
    if(window.VALMEXScanner&&typeof window.VALMEXScanner.scanPage==="function"){
      try{window.VALMEXScanner.scanPage(Number($("vmxDpi").value||300));}
      catch(e){scanInProgress=false;if(scanTimeout){clearTimeout(scanTimeout);scanTimeout=null;}status("Eroare scanare: "+e.message);b.disabled=false;b.textContent="Scanează cu HP Smart Tank 520";}
      return;
    }
    const controller=new AbortController(),requestTimeout=setTimeout(()=>controller.abort(),120000);
    try{
      const r=await fetch(BRIDGE+"/scan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:Number($("vmxDpi").value||300)}),signal:controller.signal});
      const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||"Scanarea nu a reușit.");
      if(!d.imageData)throw Error("Scannerul nu a returnat imaginea paginii.");
      pages.push({url:"data:"+d.mimeType+";base64,"+d.imageData,name:d.fileName,rotate:0});render();status("Pagina a fost scanată. Poți adăuga alte pagini.");
    }catch(e){status(e.name==="AbortError"?"Conexiunea cu scannerul a expirat după 120 de secunde.": "Eroare scanare: "+e.message);alert("VALMEX Scanner: "+(e.name==="AbortError"?"Conexiunea a expirat. Verifică scannerul și încearcă din nou.":e.message));}
    finally{clearTimeout(requestTimeout);scanInProgress=false;if(scanTimeout){clearTimeout(scanTimeout);scanTimeout=null;}b.disabled=false;b.textContent="Scanează cu HP Smart Tank 520";}
  }
  function fileToDataUrl(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
  function render(){
    const host=$("vmxScanPages");if(!host)return;
    host.innerHTML=pages.map((p,i)=>'<div style="border:1px solid #e5e8ed;border-radius:9px;padding:7px;background:#fafafa"><img src="'+p.url+'" alt="Pagina '+(i+1)+'" style="width:100%;height:145px;object-fit:contain;background:#fff;border-radius:6px"><div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:11px"><b>Pagina '+(i+1)+'</b><span style="display:flex;gap:5px"><button type="button" data-rotate-page="'+i+'" class="btn" style="padding:4px 8px">Rotește</button><button type="button" data-remove-page="'+i+'" class="btn" style="padding:4px 8px">Elimină</button></span></div><div class="muted" style="font-size:10px;overflow-wrap:anywhere">'+esc(p.name)+'</div></div>').join("");
    host.querySelectorAll("[data-remove-page]").forEach(b=>b.onclick=()=>{pages.splice(Number(b.dataset.removePage),1);hidePdf();render();});
    host.querySelectorAll("[data-rotate-page]").forEach(b=>b.onclick=()=>{const p=pages[Number(b.dataset.rotatePage)];p.rotate=((p.rotate||0)+90)%360;hidePdf();render();});
    host.querySelectorAll("img").forEach((img,i)=>{img.style.transform="rotate("+(pages[i].rotate||0)+"deg)";});
    $("vmxMakePdf").disabled=!pages.length;$("vmxClearPages").disabled=!pages.length;
  }
  function hidePdf(){if(pdfUrl){URL.revokeObjectURL(pdfUrl);pdfUrl=null;}const box=$("vmxPdfPreview");if(box){box.style.display="none";box.querySelector("iframe").src="about:blank";}}
  function imageSize(page){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{const rotated=(page.rotate||0)%180!==0,canvas=document.createElement("canvas");canvas.width=rotated?im.naturalHeight:im.naturalWidth;canvas.height=rotated?im.naturalWidth:im.naturalHeight;const ctx=canvas.getContext("2d");ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate((page.rotate||0)*Math.PI/180);ctx.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2);resolve({data:canvas.toDataURL("image/jpeg",.92),w:canvas.width,h:canvas.height});};im.onerror=reject;im.src=page.url;});}
  async function makePdf(){
    if(!window.jspdf||!window.jspdf.jsPDF){alert("Generatorul PDF nu s-a încărcat. Reîncarcă pagina.");return;}
    const btn=$("vmxMakePdf");btn.disabled=true;btn.textContent="Se pregătește PDF-ul…";
    try{
      const pdf=new window.jspdf.jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
      for(let i=0;i<pages.length;i++){
        if(i)pdf.addPage("a4","portrait");
        const x=await imageSize(pages[i]),maxW=194,maxH=281,scale=Math.min(maxW/x.w,maxH/x.h),w=x.w*scale,h=x.h*scale;
        pdf.addImage(x.data,"JPEG",(210-w)/2,(297-h)/2,w,h,undefined,"FAST");
      }
      const blob=pdf.output("blob");if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=URL.createObjectURL(blob);
      const box=$("vmxPdfPreview");box.querySelector("iframe").src=pdfUrl;box.style.display="block";status("Previzualizare pregătită: "+pages.length+" pagini. Verifică documentul înainte de salvare.");
    }catch(e){alert("PDF-ul nu a putut fi pregătit: "+e.message);}
    finally{btn.disabled=!pages.length;btn.textContent="Previzualizează PDF";}
  }
  async function savePdf(){
    if(!pdfUrl){alert("Generează mai întâi previzualizarea PDF.");return;}
    const form=$("uploadForm"),input=$("docFile"),category=$("docCategory");
    if(!form||!input||!category){status("Eroare: formularul de arhivare nu este disponibil.");alert("Formularul de arhivare VALMEX nu a fost găsit.");return;}
    try{
      const blob=await (await fetch(pdfUrl)).blob();
      const file=new File([blob],"document-scanat-"+new Date().toISOString().slice(0,10)+".pdf",{type:"application/pdf"});
      const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;
      if(!category.value){category.value="alt_document";category.dispatchEvent(new Event("change",{bubbles:true}));}
      if(typeof form.reportValidity==="function"&&!form.reportValidity()){status("Completează câmpurile obligatorii ale documentului înainte de arhivare.");return;}
      status("Trimit documentul spre arhivare…");
      if(form.requestSubmit)form.requestSubmit();else form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
    }catch(e){status("Eroare la pregătirea salvării: "+e.message);alert("Documentul nu a putut fi pregătit pentru salvare: "+e.message);}
  }
  window.VALMEX_DOCUMENT_SCANNER_RESET=function(){pages=[];scanInProgress=false;if(scanTimeout){clearTimeout(scanTimeout);scanTimeout=null;}hidePdf();render();};
  document.addEventListener("DOMContentLoaded",panel);
  if(document.readyState!=="loading")panel();
})();