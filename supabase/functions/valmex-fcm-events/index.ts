import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendValmexFcm } from "../_shared/valmex-fcm.ts";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
  status,
  headers:{"Content-Type":"application/json","Cache-Control":"no-store"}
});

function envValue(name:string):string {
  const raw=Deno.env.get(name);
  if(!raw)throw new Error("Missing server configuration: "+name);
  try{
    const parsed=JSON.parse(raw);
    if(typeof parsed.default==="string"&&parsed.default)return parsed.default;
  }catch{/* allow legacy direct secret */}
  return raw;
}

async function isActiveClient(admin:any,clientId:string):Promise<boolean>{
  const {data,error}=await admin.from("clients").select("id,deleted_at").eq("id",clientId).maybeSingle();
  if(error)throw error;
  return !!data&&!data.deleted_at;
}
async function isActiveProject(admin:any,projectId:string):Promise<boolean>{
  const {data:project,error}=await admin.from("projects").select("id,deleted_at,client_id").eq("id",projectId).maybeSingle();
  if(error)throw error;
  if(!project||project.deleted_at)return false;
  return !project.client_id||await isActiveClient(admin,project.client_id);
}
async function isActiveOfferContext(admin:any,offer:any):Promise<boolean>{
  if(offer.client_id&&!(await isActiveClient(admin,offer.client_id)))return false;
  const linkedIds:string[]=[];
  if(offer.project_id)linkedIds.push(offer.project_id);
  const {data:links,error}=await admin.from("quotation_projects").select("project_id").eq("quotation_id",offer.id);
  if(error)throw error;
  (links||[]).forEach((row:any)=>{if(row.project_id)linkedIds.push(row.project_id);});
  const unique=[...new Set(linkedIds)];
  if(!unique.length)return true;
  for(const id of unique){if(await isActiveProject(admin,id))return true;}
  return false;
}

Deno.serve(async(req:Request)=>{
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  const expected=Deno.env.get("VALMEX_CRON_SECRET");
  const supplied=req.headers.get("x-valmex-cron-secret");
  if(!expected||!supplied||supplied!==expected)return json({error:"Unauthorized"},401);

  try{
    const body=await req.json();
    const category=String(body.category||"");
    const recordId=String(body.record_id||"");
    const operation=String(body.operation||"");
    const eventId=String(body.event_key||"").slice(0,180);
    if(!["offer","task","project"].includes(category))return json({error:"Invalid category"},400);
    if(!/^[0-9a-f-]{36}$/i.test(recordId))return json({error:"Invalid record id"},400);
    if(!["INSERT","UPDATE"].includes(operation))return json({error:"Invalid operation"},400);
    if(!eventId)return json({error:"Missing event key"},400);

    const url=Deno.env.get("SUPABASE_URL");
    if(!url)return json({error:"Supabase URL is not configured"},500);
    const admin=createClient(url,envValue("SUPABASE_SECRET_KEYS"),{
      auth:{persistSession:false,autoRefreshToken:false}
    });

    let title="",message="",targetUrl="",data:Record<string,unknown>={event_id:eventId},recipientScope:string[]|undefined;
    if(category==="offer"){
      const {data:offer,error}=await admin.from("quotations")
        .select("id,quotation_code,title,client_id,project_id,status,is_current,version")
        .eq("id",recordId).maybeSingle();
      if(error)throw error;
      if(!offer||offer.is_current===false)return json({success:true,skipped:"Offer is not current or no longer exists"});
      if(!(await isActiveOfferContext(admin,offer)))return json({success:true,skipped:"Offer is linked only to archived CRM records"});
      let clientName="";
      if(offer.client_id){
        const {data:client,error:clientError}=await admin.from("clients")
          .select("first_name,last_name").eq("id",offer.client_id).maybeSingle();
        if(clientError)throw clientError;
        clientName=[client?.first_name,client?.last_name].filter(Boolean).join(" ");
      }
      title="Ofertă nouă VALMEX";
      message=[offer.title||"Ofertă nouă",offer.quotation_code,clientName].filter(Boolean).join(" · ");
      targetUrl="https://valmex.md/Crm/oferte.html";
      data={...data,offer_id:offer.id};
    }else if(category==="task"){
      const {data:task,error}=await admin.from("tasks")
        .select("id,title,assigned_to,participant_ids,project_id,client_id,status,due_at,starts_at,archived_at").eq("id",recordId).maybeSingle();
      if(error)throw error;
      if(!task)return json({success:true,skipped:"Task no longer exists"});
      if(task.archived_at)return json({success:true,skipped:"Task is archived"});
      if(task.project_id&&!(await isActiveProject(admin,task.project_id)))return json({success:true,skipped:"Task belongs to an archived project"});
      if(task.client_id&&!(await isActiveClient(admin,task.client_id)))return json({success:true,skipped:"Task belongs to an archived client"});
      const actualRecipients=[...new Set([task.assigned_to,...(Array.isArray(task.participant_ids)?task.participant_ids:[])].filter((id):id is string=>typeof id==="string"&&/^[0-9a-f-]{36}$/i.test(id)))];
      if(Array.isArray(body.recipient_ids)){
        const requested=body.recipient_ids.filter((id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f-]{36}$/i.test(id));
        recipientScope=actualRecipients.filter(id=>requested.includes(id));
      }else{
        recipientScope=task.assigned_to?[task.assigned_to]:[];
      }
      if(!recipientScope.length)return json({success:true,skipped:"No eligible task recipients"});
      title=operation==="INSERT"?"Sarcină nouă VALMEX":"Actualizare sarcină VALMEX";
      message=(operation==="INSERT"?"Sarcină nouă: ":"Actualizare programare: ")+(task.title||"Sarcină");
      targetUrl="https://valmex.md/Crm/sarcini.html?task="+encodeURIComponent(task.id);
      data={...data,task_id:task.id,project_id:task.project_id||"",starts_at:task.starts_at||""};
    }else{
      const {data:project,error}=await admin.from("projects")
        .select("id,title,manager_id,status,deleted_at,client_id").eq("id",recordId).maybeSingle();
      if(error)throw error;
      if(!project||!project.manager_id)return json({success:true,skipped:"Project has no manager or no longer exists"});
      if(project.deleted_at||!(await isActiveProject(admin,project.id)))return json({success:true,skipped:"Project or its client is archived"});
      title=operation==="INSERT"?"Proiect nou VALMEX":"Actualizare proiect VALMEX";
      message=(operation==="INSERT"?"Proiect nou: ":"Proiect actualizat: ")+(project.title||"Proiect")+(project.status?" · "+project.status:"");
      targetUrl="https://valmex.md/Crm/fisa-proiect.html?id="+encodeURIComponent(project.id);
      data={...data,project_id:project.id};
    }

    const result=await sendValmexFcm(admin,category,title,message,targetUrl,data,recipientScope);
    return json({success:true,category,record_id:recordId,...result});
  }catch(error){
    const message=error instanceof Error?error.message:"Internal server error";
    console.error("VALMEX FCM event dispatch failed:",message);
    return json({error:"FCM event dispatch failed"},500);
  }
});
