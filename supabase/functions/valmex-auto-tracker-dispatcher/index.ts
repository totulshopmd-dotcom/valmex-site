import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Headers":"content-type,authorization,apikey,x-valmex-cron-secret","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Content-Type":"application/json"};
Deno.serve(async(req)=>{
 const headers={...cors,"Access-Control-Allow-Origin":"https://valmex.md"};
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 const respond=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method!=="POST")return respond(405,{error:"method"});
 try{
  const secret=req.headers.get("x-valmex-cron-secret")||"",url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!secret||!url||!key)return respond(401,{error:"cron_auth_required"});
  const vr=await fetch(url+"/rest/v1/rpc/valmex_auto_tracker_verify_cron_secret",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_secret:secret})});
  if(!vr.ok||(await vr.json())!==true)return respond(403,{error:"invalid_cron_secret"});
  const body=await req.json().catch(()=>({})),mode=body.mode==="dispatch"?"dispatch":"preview",limit=Math.max(1,Math.min(10,Number(body.limit)||5));
  const callRpc=async(name,args)=>{const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(args)});if(!r.ok)throw new Error(name+":"+await r.text());return r.json();};
  if(mode==="preview"){
   const rows=await callRpc("valmex_auto_tracker_delivery_guard",{p_limit:limit});
   return respond(200,{ok:true,mode,real_push_sent:false,sending_enabled:false,checked:rows.length,rows});
  }
  if(Deno.env.get("VALMEX_AUTO_TRACKER_SENDING")!=="true")return respond(200,{ok:true,mode,real_push_sent:false,sending_enabled:false,reason:"sender_feature_flag_off"});
  const attempts=await callRpc("valmex_auto_tracker_guard_claim",{p_limit:limit}),results=[];
  for(const a of attempts){
   const r=await fetch(url+"/functions/v1/valmex-auto-tracker-sender",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json","x-valmex-cron-secret":secret},body:JSON.stringify({attempt_id:a.attempt_id})});
   const result=await r.json().catch(()=>({error:"invalid_sender_response"}));
   results.push({attempt_id:a.attempt_id,http_status:r.status,result});
  }
  return respond(200,{ok:true,mode,checked:attempts.length,real_push_sent:results.some(x=>x.result?.real_push_sent===true),results});
 }catch(e){return respond(500,{error:String(e),real_push_sent:false});}
});