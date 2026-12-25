(function(){
"use strict";
const BUCKET="valmex-task-comments";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateLabel=v=>{if(!v)return "Fără termen";const d=new Date(v);return Number.isNaN(d.getTime())?"Dată indisponibilă":d.toLocaleString("ro-MD",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})};
const safeName=v=>String(v||"atasament").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(-90)||"atasament";
function addStyles(){
 if(document.getElementById("vmx-task-comments-style"))return;
 const style=document.createElement("style");style.id="vmx-task-comments-style";
 style.textContent=[
 ".vmx-task-layer{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(12,18,28,.62);backdrop-filter:blur(4px)}",
 ".vmx-task-card{display:flex;flex-direction:column;width:min(760px,100%);max-height:92dvh;overflow:hidden;border:1px solid #e4e8ee;border-radius:17px;background:#fff;box-shadow:0 24px 70px #0003}",
 ".vmx-task-header{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:18px 20px;border-bottom:1px solid #edf0f3}",
 ".vmx-task-kicker{color:#aeb5bf;font-size:10px;font-weight:850;letter-spacing:.1em;text-transform:uppercase}",
 ".vmx-task-title{margin:5px 0 0;color:#202938;font-size:20px;font-weight:850;line-height:1.25;overflow-wrap:anywhere}",
 ".vmx-task-subtitle{margin-top:5px;color:#87909c;font-size:11px}",
 ".vmx-task-close{display:grid;place-items:center;width:38px;height:38px;flex:none;border:1px solid #e3e7ed;border-radius:11px;background:#f8f9fb;color:#475467;font-size:20px;cursor:pointer}",
 ".vmx-task-body{min-height:0;overflow:auto;padding:17px 20px}",
 ".vmx-task-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-bottom:14px}",
 ".vmx-task-info{min-width:0;padding:11px;border:1px solid #e9edf2;border-radius:10px;background:#fafbfc}",
 ".vmx-task-info small{display:block;margin-bottom:5px;color:#87909c;font-size:10px;font-weight:800;text-transform:uppercase}",
 ".vmx-task-info b{display:block;color:#303c4a;font-size:12px;line-height:1.4;overflow-wrap:anywhere}",
 ".vmx-task-description{padding:12px;border:1px solid #e9edf2;border-radius:10px;color:#4e5968;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}",
 ".vmx-task-section{margin:18px 0 9px;color:#283444;font-size:13px;font-weight:850}",
 ".vmx-task-comments{display:grid;gap:9px}",
 ".vmx-task-empty{padding:19px 12px;border:1px dashed #d9dee5;border-radius:10px;text-align:center;color:#818b98;font-size:11px}",
 ".vmx-task-comment{padding:11px;border:1px solid #e7ebf0;border-radius:10px;background:#fff}",
 ".vmx-task-comment-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px}",
 ".vmx-task-author{color:#303b49;font-size:11px;font-weight:850}.vmx-task-date{margin-left:6px;color:#8a94a0;font-size:10px;font-weight:400}",
 ".vmx-task-comment-content{color:#475467;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}",
 ".vmx-task-files{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}",
 ".vmx-task-file{display:inline-flex;align-items:center;gap:7px;max-width:100%;padding:6px 8px;border:1px solid #e7ebf0;border-radius:8px;background:#fafbfc;color:#394657;font-size:10px;font-weight:700;text-decoration:none;overflow-wrap:anywhere}",
 ".vmx-task-file img{width:34px;height:34px;object-fit:cover;border-radius:5px}",
 ".vmx-task-delete{border:0;background:transparent;color:#b42330;font-size:10px;font-weight:750;cursor:pointer}",
 ".vmx-task-form{display:grid;gap:9px;margin-top:12px;padding:12px;border:1px solid #e5e9ef;border-radius:11px;background:#fafbfc}",
 ".vmx-task-form label{color:#394657;font-size:11px;font-weight:800}.vmx-task-form textarea{width:100%;min-height:85px;padding:10px;border:1px solid #d7dce3;border-radius:9px;background:#fff;font:12px Arial,sans-serif;resize:vertical}",
 ".vmx-task-form input[type=file]{width:100%;padding:8px;border:1px dashed #cbd2db;border-radius:9px;background:#fff;font-size:11px}",
 ".vmx-task-hint,.vmx-task-error{font-size:10px;line-height:1.4;color:#7b8491}.vmx-task-error{color:#b42330;min-height:15px}",
 ".vmx-task-submit{justify-self:end;min-height:39px;padding:0 15px;border:1px solid #e30613;border-radius:9px;background:#e30613;color:#fff;font-size:12px;font-weight:800;cursor:pointer}.vmx-task-submit:disabled{opacity:.6;cursor:wait}",
 ".vmx-task-readonly{margin-top:12px;padding:10px 12px;border-radius:9px;background:#f5f6f8;color:#7b8490;font-size:11px;line-height:1.45}",
 ".vmx-task-footer{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:13px 20px;border-top:1px solid #edf0f3;background:#fafbfc}",
 ".vmx-task-footer button{min-height:39px;padding:0 14px;border:1px solid #e1e5eb;border-radius:9px;background:#fff;color:#344054;font-size:11px;font-weight:800;cursor:pointer}.vmx-task-footer .vmx-task-edit{border-color:#e30613;background:#e30613;color:#fff}",
 "@media(max-width:600px){.vmx-task-layer{align-items:flex-end;padding:7px}.vmx-task-card{width:100%;max-height:95dvh;border-radius:15px}.vmx-task-header{padding:14px}.vmx-task-body{padding:13px}.vmx-task-footer{padding:11px 13px}.vmx-task-footer button{flex:1}.vmx-task-grid{gap:7px}.vmx-task-info{padding:9px}.vmx-task-title{font-size:17px}.vmx-task-comment-head{align-items:flex-start;flex-direction:column}.vmx-task-submit{width:100%}}",
 "@media(prefers-reduced-motion:reduce){.vmx-task-card{animation:none}}"
 ].join("");
 document.head.appendChild(style);
}
function open(options){
 const {db,task,userId,profiles=[],canWrite=false,canEdit=false,onEdit,onChanged}=options||{};
 if(!db||!task||!userId)return;
 addStyles();
 const byId=new Map(profiles.map(p=>[p.id,p]));
 const overlay=document.createElement("div");overlay.className="vmx-task-layer";
 overlay.innerHTML='<section class="vmx-task-card" role="dialog" aria-modal="true" aria-labelledby="vmxTaskTitle"><header class="vmx-task-header"><div><div class="vmx-task-kicker">VALMEX · FIȘĂ SARCINĂ</div><h2 class="vmx-task-title" id="vmxTaskTitle">'+esc(task.title)+'</h2><div class="vmx-task-subtitle">'+esc(options.projectLabel||"Sarcină CRM")+'</div></div><button type="button" class="modal-close vmx-task-close" aria-label="Închide" title="Închide">×</button></header><div class="vmx-task-body"><div class="vmx-task-grid"><div class="vmx-task-info"><small>Responsabil</small><b>'+esc(byId.get(task.assigned_to)?.full_name||"Neatribuit")+'</b></div><div class="vmx-task-info"><small>Termen</small><b>'+esc(dateLabel(task.due_at))+'</b></div><div class="vmx-task-info"><small>Prioritate</small><b>'+esc(({scazuta:"Scăzută",normala:"Normală",ridicata:"Ridicată",urgenta:"Urgentă"})[task.priority]||task.priority||"Normală")+'</b></div><div class="vmx-task-info"><small>Status</small><b>'+esc(({nou:"Nouă",in_lucru:"În lucru",finalizata:"Finalizată",anulata:"Anulată"})[task.status]||task.status)+'</b></div><div class="vmx-task-info"><small>Creată de</small><b>'+esc(byId.get(task.created_by)?.full_name||"Utilizator CRM")+'</b></div><div class="vmx-task-info"><small>Înregistrată</small><b>'+esc(dateLabel(task.created_at))+'</b></div></div><div class="vmx-task-section">Descriere</div><div class="vmx-task-description">'+(task.description?esc(task.description):'<span style="color:#8b95a2">Nu a fost adăugată o descriere.</span>')+'</div><div class="vmx-task-section">Comentarii și documente</div><div class="vmx-task-comments"><div class="vmx-task-empty">Se încarcă discuția…</div></div>'+(canWrite?'<form class="vmx-task-form"><label for="vmxTaskCommentText">Adaugă un comentariu</label><textarea id="vmxTaskCommentText" maxlength="5000" placeholder="Scrie observația despre lucrare, termen, materiale sau progres..." required></textarea><label for="vmxTaskCommentFiles">Atașează fotografii sau documente (opțional)</label><input id="vmxTaskCommentFiles" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" multiple><div class="vmx-task-hint">JPG, PNG, WEBP sau PDF · maximum 10 MB per fișier · maximum 10 fișiere.</div><button type="submit" class="vmx-task-submit">Publică comentariul</button><div class="vmx-task-error" role="status"></div></form>':'<div class="vmx-task-readonly">Ai acces la vizualizarea sarcinii. Pentru a adăuga comentarii, trebuie să fii responsabilul sau creatorul sarcinii ori să ai drept de gestionare.</div>')+'</div><footer class="vmx-task-footer"><button type="button" data-close>Închide</button>'+(canEdit?'<button type="button" class="vmx-task-edit" data-edit>Editează sarcina</button>':'')+'</footer></section>';
 document.body.appendChild(overlay);
 const close=()=>overlay.remove();
 overlay.querySelector(".vmx-task-close").addEventListener("click",close);
 overlay.querySelector("[data-close]").addEventListener("click",close);
 overlay.addEventListener("click",e=>{if(e.target===overlay)close()});
 overlay.querySelector("[data-edit]")?.addEventListener("click",()=>{close();onEdit?.()});
 const host=overlay.querySelector(".vmx-task-comments"),form=overlay.querySelector(".vmx-task-form"),filesInput=overlay.querySelector("#vmxTaskCommentFiles");
 let pending=[];
 if(filesInput)filesInput.addEventListener("change",()=>{
  const selected=Array.from(filesInput.files||[]),error=overlay.querySelector(".vmx-task-error");
  const bad=selected.find(file=>!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)||file.size>10*1024*1024);
  if(bad){error.textContent=bad.size>10*1024*1024?"Fișierul "+bad.name+" depășește 10 MB.":"Format neacceptat: "+bad.name;filesInput.value="";return}
  if(pending.length+selected.length>10){error.textContent="Maximum 10 fișiere per comentariu.";filesInput.value="";return}
  pending=pending.concat(selected);filesInput.value="";
  overlay.querySelector(".vmx-task-hint").textContent=pending.length?pending.map(file=>file.name).join(" · "):"Nu sunt fișiere selectate.";
 });
 async function loadComments(){
  const {data,error}=await db.from("task_comments").select("id,content,attachments,created_by,created_at").eq("task_id",task.id).order("created_at",{ascending:true});
  if(error)throw error;const rows=data||[];
  if(!rows.length){host.innerHTML='<div class="vmx-task-empty">Nu există comentarii pentru această sarcină.</div>';return}
  const cards=await Promise.all(rows.map(async comment=>{
   const author=byId.get(comment.created_by),attachments=Array.isArray(comment.attachments)?comment.attachments:[];
   const links=await Promise.all(attachments.map(async file=>{
    const {data:signed,error:signedError}=await db.storage.from(BUCKET).createSignedUrl(file.path,3600);
    if(signedError||!signed?.signedUrl)return '<span class="vmx-task-file">'+esc(file.name||"Fișier indisponibil")+' · indisponibil</span>';
    return '<a class="vmx-task-file" href="'+esc(signed.signedUrl)+'" target="_blank" rel="noopener">'+(String(file.mime||"").startsWith("image/")?'<img src="'+esc(signed.signedUrl)+'" alt="">':"PDF")+'<span>'+esc(file.name||"Deschide fișierul")+'</span></a>';
   }));
   const canDelete=comment.created_by===userId||canWrite;
   return '<article class="vmx-task-comment"><div class="vmx-task-comment-head"><div><span class="vmx-task-author">'+esc(author?.full_name||"Utilizator CRM")+'</span><span class="vmx-task-date">· '+esc(dateLabel(comment.created_at))+'</span></div>'+(canDelete?'<button type="button" class="vmx-task-delete" data-delete="'+esc(comment.id)+'">Șterge</button>':'')+'</div><div class="vmx-task-comment-content">'+esc(comment.content)+'</div>'+(links.length?'<div class="vmx-task-files">'+links.join("")+'</div>':'')+'</article>';
  }));
  host.innerHTML=cards.join("");
  host.querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>deleteComment(rows.find(row=>row.id===button.dataset.delete))));
 }
 async function deleteComment(comment){
  if(!comment||!(comment.created_by===userId||canWrite))return;
  if(!confirm("Ștergi definitiv acest comentariu și atașamentele sale?"))return;
  const errorBox=overlay.querySelector(".vmx-task-error");
  try{
   const paths=(Array.isArray(comment.attachments)?comment.attachments:[]).map(file=>file.path).filter(Boolean);
   if(paths.length){const {error}=await db.storage.from(BUCKET).remove(paths);if(error)throw error}
   const {error}=await db.from("task_comments").delete().eq("id",comment.id);if(error)throw error;
   await loadComments();onChanged?.();
  }catch(error){if(errorBox)errorBox.textContent="Comentariul nu a putut fi șters: "+(error.message||String(error))}
 }
 if(form)form.addEventListener("submit",async event=>{
  event.preventDefault();const content=overlay.querySelector("#vmxTaskCommentText").value.trim(),submit=overlay.querySelector(".vmx-task-submit"),errorBox=overlay.querySelector(".vmx-task-error");
  if(!content){errorBox.textContent="Scrie un comentariu înainte de publicare.";return}
  submit.disabled=true;submit.textContent="Se publică…";errorBox.textContent="";let commentId=null,uploaded=[];
  try{
   const {data:comment,error:createError}=await db.from("task_comments").insert({task_id:task.id,content,created_by:userId,attachments:[]}).select("id").single();
   if(createError)throw createError;commentId=comment.id;const attachments=[];
   for(const file of pending){
    const path=task.id+"/"+commentId+"/"+crypto.randomUUID()+"-"+safeName(file.name);
    const {error:uploadError}=await db.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError)throw uploadError;uploaded.push(path);attachments.push({path,name:file.name,mime:file.type,size:file.size});
   }
   if(attachments.length){const {error:updateError}=await db.from("task_comments").update({attachments,updated_at:new Date().toISOString()}).eq("id",commentId);if(updateError)throw updateError}
   pending=[];overlay.querySelector("#vmxTaskCommentText").value="";overlay.querySelector(".vmx-task-hint").textContent="Nu sunt fișiere selectate.";
   await loadComments();onChanged?.();
  }catch(error){
   if(uploaded.length)await db.storage.from(BUCKET).remove(uploaded);
   if(commentId)await db.from("task_comments").delete().eq("id",commentId);
   errorBox.textContent="Comentariul nu a putut fi publicat: "+(error.message||String(error));
  }finally{submit.disabled=false;submit.textContent="Publică comentariul"}
 });
 loadComments().catch(error=>{host.innerHTML='<div class="vmx-task-empty">Comentariile nu au putut fi încărcate: '+esc(error.message||error)+'</div>'});
}
window.VALMEX_TASK_COMMENTS={open};
})();