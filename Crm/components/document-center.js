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
  ["pdf-brand",base+"services/pdf-brand.js?v=20261212-standard1",()=>!!w.VALMEX_PDF_BRAND_HEADER],
  ["template",base+"components/document-center-template.js?v=20261213-flow2",()=>typeof w.VALMEX_DOCUMENT_CENTER_TEMPLATE==="string"],
  ["runtime-flow12","https://raw.githubusercontent.com/totulshopmd-dotcom/valmex-site/3f816c96862407ce3a562fc2e33e8a4593ac7beb/Crm/components/document-center-runtime.js",()=>w.VALMEX_DOCUMENT_CENTER_RUNTIME_VERSION==="20261213-flow12"],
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
