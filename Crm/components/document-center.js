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
  ["jszip","https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",()=>!!w.JSZip],
  ["jspdf","https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",()=>!!(w.jspdf&&w.jspdf.jsPDF)],
  ["pdf-brand",base+"services/pdf-brand.js?v=20261212-standard1",()=>!!w.VALMEX_PDF_BRAND_HEADER],
  ["scanner",base+"components/document-scanner.js?v=20261208-4",()=>!!w.VALMEXScanner],
  ["runtime",base+"components/document-center-runtime.js",()=>!!w.VALMEX_DOCUMENT_CENTER_RUNTIME]
 ];
 const loaded=new Map();
 function load(dep){
  const [key,src,ready]=dep;
  if(ready())return Promise.resolve();
  if(loaded.has(key))return loaded.get(key);
  const promise=new Promise((resolve,reject)=>{
   const existing=d.querySelector('script[data-valmex-document-dep="'+key+'"]');
   const script=existing||d.createElement("script");
   script.src=src;script.async=false;script.dataset.valmexDocumentDep=key;
   script.onload=()=>ready()?resolve():reject(new Error("Dependența "+key+" nu a inițializat serviciul necesar."));
   script.onerror=()=>reject(new Error("Nu s-a putut încărca dependența "+key+"."));
   if(!existing)d.head.appendChild(script);
  });
  loaded.set(key,promise);return promise;
 }
 async function ensureDependencies(){
  for(const dep of deps)await load(dep);
 }
 async function mount({host,clientId=null,projectId=null,operation=null,source="crm"}={}){
  if(!host)throw new Error("Este necesar containerul Document Center.");
  if(host.__valmexDocumentCenter){host.__valmexDocumentCenter.destroy();host.__valmexDocumentCenter=null;}
  await ensureDependencies();
  const response=await fetch(base+"components/document-center-template.html",{cache:"no-cache",credentials:"same-origin"});
  if(!response.ok)throw new Error("Șablonul Document Center nu a putut fi încărcat ("+response.status+").");
  const template=await response.text();
  const shadow=host.shadowRoot||host.attachShadow({mode:"open"});
  shadow.innerHTML=template;
  const runtime=w.VALMEX_DOCUMENT_CENTER_RUNTIME;
  const instance=await runtime.mount({host,root:shadow,context:{clientId,projectId,operation,source}});
  const api={destroy(){instance.destroy();host.__valmexDocumentCenter=null;},root:shadow};
  host.__valmexDocumentCenter=api;
  return api;
 }
 w.VALMEX_DOCUMENT_CENTER={mount};
})(window,document);
