(function(){
 "use strict";
 const section=document.getElementById("crmPortfolioSection");
 const grid=document.getElementById("crmPortfolioGrid");
 if(!section||!grid)return;

 const SUPABASE_URL="https://qejnbbzhpvfjeqzwotwt.supabase.co";
 const SUPABASE_KEY="sb_publishable_xbF3ggFeZ475werOTmFWvA_Ho_cxYov";
 const categoryLabels={
  acoperisuri:"Acoperișuri",
  fatade:"Fațade decorative",
  amk:"Fațade AMK",
  pavaje:"Pavaje",
  garduri:"Garduri și porți",
  altele:"Alte lucrări"
 };

 function signedPhotoUrl(value){
  try{
   const url=new URL(String(value||""));
   return url.protocol==="https:" &&
    url.origin===SUPABASE_URL &&
    url.pathname.includes("/storage/v1/object/sign/valmex-clienti/") &&
    url.searchParams.has("token") ? url.href : "";
  }catch(_){return ""}
 }

 function makeText(tag,className,value){
  const el=document.createElement(tag);
  if(className)el.className=className;
  el.textContent=String(value||"");
  return el;
 }

 function buildCard(project){
  const photos=(Array.isArray(project.photos)?project.photos:[])
   .map(photo=>({photo,url:signedPhotoUrl(photo.url)}))
   .filter(item=>item.url)
   .slice(0,8);
  if(!photos.length)return null;

  const card=document.createElement("article");
  card.className="story-card crm-portfolio-card";
  const main=document.createElement("div");
  main.className="story-main";
  const category=makeText("span","story-cat",categoryLabels[project.category]||"Proiect VALMEX");
  const mainLink=document.createElement("a");
  mainLink.href=photos[0].url;mainLink.target="_blank";mainLink.rel="noopener noreferrer";
  const mainImage=document.createElement("img");
  mainImage.className="story-main-img";mainImage.src=photos[0].url;
  mainImage.alt="Fotografie din proiect VALMEX";mainImage.loading="lazy";mainImage.decoding="async";
  mainLink.appendChild(mainImage);main.append(category,mainLink);card.appendChild(main);

  if(photos.length>1){
   const thumbs=document.createElement("div");thumbs.className="story-thumbs";
   photos.forEach((item,index)=>{
    const button=document.createElement("button");
    button.type="button";button.className="story-thumb"+(index===0?" active":"");
    button.setAttribute("aria-label","Vezi etapa: "+String(item.photo.stage||"Fotografie"));
    const thumb=document.createElement("img");
    thumb.src=item.url;thumb.alt="";thumb.loading="lazy";thumb.decoding="async";
    button.appendChild(thumb);
    button.addEventListener("click",()=>{
     thumbs.querySelectorAll(".story-thumb").forEach(el=>el.classList.toggle("active",el===button));
     mainImage.src=item.url;mainLink.href=item.url;
     mainLink.setAttribute("aria-label","Deschide fotografia: "+String(item.photo.stage||"Proiect"));
    });
    thumbs.appendChild(button);
   });
   card.appendChild(thumbs);
  }

  const body=document.createElement("div");body.className="story-body";
  const heading=makeText("h3","story-title",project.title+" — "+project.location);
  const description=makeText("p","story-desc",project.description);
  body.append(heading,description);
  card.appendChild(body);
  return card;
 }

 async function loadPortfolio(){
  try{
   const response=await fetch(SUPABASE_URL+"/functions/v1/valmex-public-portfolio",{
    method:"POST",
    headers:{"apikey":SUPABASE_KEY,"Content-Type":"application/json"},
    body:"{}",
    cache:"no-store"
   });
   if(!response.ok)throw new Error("Portfolio endpoint returned "+response.status);
   const data=await response.json();
   const projects=Array.isArray(data.projects)?data.projects:[];
   const fragment=document.createDocumentFragment();
   let rendered=0;
   projects.forEach(project=>{
    if(!project||!project.title||!project.location||!project.description)return;
    const card=buildCard(project);
    if(card){fragment.appendChild(card);rendered++}
   });
   if(!rendered)return;
   grid.replaceChildren(fragment);
   section.hidden=false;
  }catch(error){
   console.warn("VALMEX CRM public portfolio unavailable:",error);
   section.hidden=true;
  }
 }

 loadPortfolio();
})();