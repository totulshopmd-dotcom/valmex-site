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
        const title=reminder.title||"Reamintire VALMEX";
        const body=reminder.message||title;
        const target=reminder.target_url||"https://valmex.md/Crm/";
        const payload={
          reminder_id:reminder.id,
          entity_type:reminder.entity_type,
          entity_id:reminder.entity_id||"",
          source_type:reminder.source_type||"",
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