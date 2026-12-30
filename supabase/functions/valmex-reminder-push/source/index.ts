import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendValmexFcm } from "../_shared/valmex-fcm.ts";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
  status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}
});
function key(name:string):string{
  const raw=Deno.env.get(name);
  if(!raw)throw new Error("Missing "+name);
  try{const parsed=JSON.parse(raw);if(typeof parsed.default==="string"&&parsed.default)return parsed.default;}catch{}
  return raw;
}

async function activeClient(admin:any,id:string):Promise<boolean>{
  const {data,error}=await admin.from("clients").select("id,deleted_at").eq("id",id).maybeSingle();
  if(error)throw error;
  return !!data&&!data.deleted_at;
}
async function activeProject(admin:any,id:string):Promise<boolean>{
  const {data,error}=await admin.from("projects").select("id,deleted_at,client_id").eq("id",id).maybeSingle();
  if(error)throw error;
  if(!data||data.deleted_at)return false;
  return !data.client_id||await activeClient(admin,data.client_id);
}
async function activeReminderContext(admin:any,r:any):Promise<boolean>{
  if(r.client_id&&!(await activeClient(admin,r.client_id)))return false;
  if(r.project_id&&!(await activeProject(admin,r.project_id)))return false;
  if(r.entity_type==="task"&&r.entity_id){
    const {data:task,error}=await admin.from("tasks").select("id,status,project_id,client_id").eq("id",r.entity_id).maybeSingle();
    if(error)throw error;
    if(!task||["finalizata","anulata"].includes(String(task.status||"")))return false;
    if(task.project_id&&!(await activeProject(admin,task.project_id)))return false;
    if(task.client_id&&!(await activeClient(admin,task.client_id)))return false;
  }
  if(r.lead_event_id){
    const {data:lead,error}=await admin.from("lead_events").select("id").eq("id",r.lead_event_id).maybeSingle();
    if(error)throw error;
    if(!lead)return false;
  }
  if(r.quotation_id){
    const {data:quote,error}=await admin.from("quotations").select("id,client_id,project_id").eq("id",r.quotation_id).maybeSingle();
    if(error)throw error;
    if(!quote)return false;
    if(quote.client_id&&!(await activeClient(admin,quote.client_id)))return false;
    const projectIds:string[]=[];
    if(quote.project_id)projectIds.push(quote.project_id);
    const {data:links,error:linksError}=await admin.from("quotation_projects").select("project_id").eq("quotation_id",quote.id);
    if(linksError)throw linksError;
    (links||[]).forEach((x:any)=>{if(x.project_id)projectIds.push(x.project_id)});
    if(projectIds.length){
      let hasActive=false;
      for(const id of [...new Set(projectIds)])if(await activeProject(admin,id)){hasActive=true;break;}
      if(!hasActive)return false;
    }
  }
  return true;
}

Deno.serve(async(req:Request)=>{
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  const secret=Deno.env.get("VALMEX_CRON_SECRET");
  if(!secret||req.headers.get("x-valmex-cron-secret")!==secret)return json({error:"Unauthorized"},401);
  try{
    const url=Deno.env.get("SUPABASE_URL");
    if(!url)throw new Error("Missing Supabase URL");
    const admin=createClient(url,key("SUPABASE_SECRET_KEYS"),{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:rows,error}=await admin.rpc("valmex_claim_due_reminders",{p_limit:50});
    if(error)throw error;
    const results=[];
    for(const reminder of rows||[]){
      try{
        if(!(await activeReminderContext(admin,reminder))){
          const now=new Date().toISOString();
          const {error:cancelError}=await admin.from("crm_reminders").update({
            status:"cancelled",notification_sent:true,notified_at:now,claimed_at:null,updated_at:now
          }).eq("id",reminder.id);
          if(cancelError)throw cancelError;
          results.push({id:reminder.id,success:true,skipped:"Linked CRM record is no longer active"});
          continue;
        }
        const {data:admins,error:adminError}=await admin.from("profiles")
          .select("id").eq("active",true).in("role",["admin","administrator"]);
        if(adminError)throw adminError;
        const recipientSet=new Set<string>();
        if(reminder.assigned_to)recipientSet.add(reminder.assigned_to);
        (admins||[]).forEach((row:any)=>recipientSet.add(row.id));
        const recipientIds=[...recipientSet];
        const {data:preferences,error:preferenceError}=await admin.from("crm_notification_preferences")
          .select("user_id,followup,push_enabled").in("user_id",recipientIds);
        if(preferenceError)throw preferenceError;
        const preferenceMap=new Map((preferences||[]).map((row:any)=>[row.user_id,row]));
        const feedRecipients=recipientIds.filter(id=>{
          const pref:any=preferenceMap.get(id);
          return !pref||pref.followup!==false;
        });
        const eventKey="reminder:"+reminder.id;
        const reminderTitle=reminder.title||"Reamintire VALMEX";
        const reminderMessage=reminder.message||reminderTitle;
        const target=reminder.target_url||"https://valmex.md/Crm/";

        // Resolve the real CRM context so the reminder is actionable from its notification.
        let clientId=reminder.client_id||null;
        let quote:any=null;
        let project:any=null;
        if(reminder.quotation_id){
          const {data,error}=await admin.from("quotations")
            .select("id,quotation_code,title,client_id,project_id")
            .eq("id",reminder.quotation_id).maybeSingle();
          if(error)throw error;
          quote=data;
          if(!clientId)clientId=quote?.client_id||null;
        }
        if(reminder.project_id){
          const {data,error}=await admin.from("projects")
            .select("id,project_code,title,client_id")
            .eq("id",reminder.project_id).maybeSingle();
          if(error)throw error;
          project=data;
          if(!clientId)clientId=project?.client_id||null;
        }
        if(!project&&quote?.project_id){
          const {data,error}=await admin.from("projects")
            .select("id,project_code,title,client_id")
            .eq("id",quote.project_id).maybeSingle();
          if(error)throw error;
          project=data;
        }
        let client:any=null;
        if(clientId){
          const {data,error}=await admin.from("clients")
            .select("id,client_code,first_name,last_name")
            .eq("id",clientId).maybeSingle();
          if(error)throw error;
          client=data;
        }
        const clientName=client?[client.first_name,client.last_name].filter(Boolean).join(" ").trim():"";
        const clientLabel=clientName||"Client neidentificat";
        const offerLabel=quote?[quote.quotation_code,quote.title].filter(Boolean).join(" · "):"";
        const projectLabel=project?[project.project_code,project.title].filter(Boolean).join(" · "):"";
        const contextLabel=reminder.entity_type==="general"
          ? "Reamintire generală"
          : quote
            ? "Ofertă: "+(offerLabel||"Ofertă fără cod")
            : project
              ? "Proiect: "+(projectLabel||"Proiect fără denumire")
              : "Solicitare VALMEX";
        const title=reminder.entity_type==="general"
          ? "VALMEX CRM · Reamintire generală"
          : clientLabel+" · "+contextLabel;
        const body=reminderTitle+" — "+reminderMessage;
        const payload={
          reminder_id:reminder.id,
          entity_type:reminder.entity_type,
          entity_id:reminder.entity_id||"",
          source_type:reminder.source_type||"",
          client_id:clientId||"",
          client_name:clientName,
          quotation_id:quote?.id||reminder.quotation_id||"",
          quotation_code:quote?.quotation_code||"",
          quotation_title:quote?.title||"",
          project_id:project?.id||reminder.project_id||"",
          project_code:project?.project_code||"",
          project_title:project?.title||"",
          target_url:target
        };
        for(const recipient of feedRecipients){
          const {error:insertError}=await admin.from("crm_notifications").upsert({
            recipient_id:recipient,event_key:eventKey,event_type:"followup",title,body,
            target_url:target,payload,dedupe_key:eventKey
          },{onConflict:"recipient_id,dedupe_key",ignoreDuplicates:true});
          if(insertError)throw insertError;
        }
        const push=await sendValmexFcm(admin,"followup",title,body,target,payload,recipientIds);
        const {error:updateError}=await admin.from("crm_reminders").update({
          notification_sent:true,notified_at:new Date().toISOString(),claimed_at:null,updated_at:new Date().toISOString()
        }).eq("id",reminder.id);
        if(updateError)throw updateError;
        results.push({id:reminder.id,success:true,recipients:feedRecipients.length,push});
      }catch(error){
        await admin.from("crm_reminders").update({claimed_at:null,updated_at:new Date().toISOString()}).eq("id",reminder.id);
        results.push({id:reminder.id,success:false,error:error instanceof Error?error.message:"Processing error"});
      }
    }
    return json({success:true,processed:(rows||[]).length,results});
  }catch(error){
    console.error("VALMEX reminder dispatch failed",error);
    return json({error:"Reminder dispatch failed"},500);
  }
});