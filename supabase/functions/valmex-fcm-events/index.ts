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

    let title="",message="",targetUrl="",data:Record<string,unknown>={event_id:eventId};
    if(category==="offer"){
      const {data:offer,error}=await admin.from("quotations")
        .select("id,quotation_code,title,client_id,status,is_current,version")
        .eq("id",recordId).maybeSingle();
      if(error)throw error;
      if(!offer||offer.is_current===false)return json({success:true,skipped:"Offer is not current or no longer exists"});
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
        .select("id,title,assigned_to,project_id,status,due_at").eq("id",recordId).maybeSingle();
      if(error)throw error;
      if(!task||!task.assigned_to)return json({success:true,skipped:"Task is unassigned or no longer exists"});
      title=operation==="INSERT"?"Sarcină nouă VALMEX":"Actualizare sarcină VALMEX";
      message=(operation==="INSERT"?"Sarcină nouă: ":"Sarcină actualizată: ")+(task.title||"Sarcină");
      targetUrl="https://valmex.md/Crm/sarcini.html?task="+encodeURIComponent(task.id);
      data={...data,task_id:task.id,project_id:task.project_id||""};
    }else{
      const {data:project,error}=await admin.from("projects")
        .select("id,title,manager_id,status").eq("id",recordId).maybeSingle();
      if(error)throw error;
      if(!project||!project.manager_id)return json({success:true,skipped:"Project has no manager or no longer exists"});
      title=operation==="INSERT"?"Proiect nou VALMEX":"Actualizare proiect VALMEX";
      message=(operation==="INSERT"?"Proiect nou: ":"Proiect actualizat: ")+(project.title||"Proiect")+(project.status?" · "+project.status:"");
      targetUrl="https://valmex.md/Crm/fisa-proiect.html?id="+encodeURIComponent(project.id);
      data={...data,project_id:project.id};
    }

    const result=await sendValmexFcm(admin,category,title,message,targetUrl,data);
    return json({success:true,category,record_id:recordId,...result});
  }catch(error){
    const message=error instanceof Error?error.message:"Internal server error";
    console.error("VALMEX FCM event dispatch failed:",message);
    return json({error:"FCM event dispatch failed"},500);
  }
});
