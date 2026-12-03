import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
const cors={"Access-Control-Allow-Headers":"content-type,authorization,apikey,x-valmex-cron-secret","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Content-Type":"application/json"};
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"",secret=req.headers.get("x-valmex-cron-secret")||"";
 const headers={...cors,"Access-Control-Allow-Origin":origin==="https://www.valmex.md"?"https://www.valmex.md":"https://valmex.md"};
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"method"}),{status:405,headers});
 const respond=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return respond(500,{error:"server_config_missing",real_push_sent:false});
  let cronAuthorized=false;
  if(secret){
   const vr=await fetch(url+"/rest/v1/rpc/valmex_auto_tracker_verify_cron_secret",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_secret:secret})});
   cronAuthorized=vr.ok&&(await vr.json())===true;
  }
  if(!cronAuthorized){
   if(origin!=="https://valmex.md"&&origin!=="https://www.valmex.md")return respond(403,{error:"origin_or_cron_auth",real_push_sent:false});
   const auth=req.headers.get("authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
   if(!jwt)return respond(401,{error:"auth_required",real_push_sent:false});
   const u=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+jwt}});
   if(!u.ok)return respond(401,{error:"invalid_session",real_push_sent:false});
   const user=await u.json(),pr=await fetch(url+"/rest/v1/profiles?id=eq."+encodeURIComponent(user.id)+"&select=role,active",{headers:{apikey:key,Authorization:"Bearer "+key}});
   if(!pr.ok)throw new Error("profile_lookup_failed");
   const profile=(await pr.json())[0];
   if(!profile||profile.active!==true||!["admin","administrator"].includes(String(profile.role||"").toLowerCase()))return respond(403,{error:"admin_only",real_push_sent:false});
  }
  const b=await req.json().catch(()=>({})),attemptId=String(b.attempt_id||"");
  if(!attemptId)return respond(400,{error:"attempt_id_required",real_push_sent:false});
  const get=async(path)=>{const r=await fetch(url+"/rest/v1/"+path,{headers:{apikey:key,Authorization:"Bearer "+key}});if(!r.ok)throw new Error("db_read_failed:"+r.status);return r.json();};
  const patch=async(path,body)=>{const r=await fetch(url+"/rest/v1/"+path,{method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(body)});if(!r.ok)throw new Error("db_update_failed:"+r.status);return r.json();};
  const a=(await get("valmex_auto_tracker_delivery_attempts?id=eq."+encodeURIComponent(attemptId)+"&select=*"))[0];
  if(!a)return respond(404,{error:"attempt_not_found",real_push_sent:false});
  if(a.status!=="guarded")return respond(409,{error:"attempt_not_sendable",status:a.status,real_push_sent:false});
  const q=(await get("valmex_auto_tracker_preparation_queue?id=eq."+encodeURIComponent(a.queue_id)+"&select=*"))[0],
   v=(await get("valmex_auto_tracker_visitors?id=eq."+encodeURIComponent(a.visitor_id)+"&select=id,push_consent,consent_at,status,subscription_id,last_activity_at"))[0],
   s=a.subscription_id?(await get("valmex_native_push_subscriptions?id=eq."+encodeURIComponent(a.subscription_id)+"&select=id,active,subscription,endpoint"))[0]:null,
   setting=(await get("valmex_auto_tracker_settings?setting_key=eq.rules&select=setting_value"))[0]?.setting_value||{},
   ev=await get("valmex_auto_tracker_events?visitor_id=eq."+encodeURIComponent(a.visitor_id)+"&event_key=eq.lead_submit&select=id&limit=1");
  const limitRes=await fetch(url+"/rest/v1/rpc/valmex_auto_tracker_sender_limits",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_visitor:a.visitor_id})});
  if(!limitRes.ok)throw new Error("limit_guard_failed");
  const limits=await limitRes.json(),blockers=[];
  if(limits.cooldown_active)blockers.push("cooldown_active");
  if(limits.weekly_limit_reached)blockers.push("weekly_limit_reached");
  if(setting.enabled!==true)blockers.push("automation_disabled");
  if(!q||q.queue_status!=="prepared")blockers.push("queue_not_prepared");
  if(!q||!q.planned_at||new Date(q.planned_at)>new Date())blockers.push("not_due");
  const parseWindow=(value,fallback)=>{
   const m=String(value||"").match(/^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/);
   if(!m)return fallback;
   const start=Number(m[1])*60+Number(m[2]),end=Number(m[3])*60+Number(m[4]);
   return end>start?{start,end}:fallback;
  };
  const tz=String(setting.timezone||"Europe/Chisinau");
  const windows=[
   parseWindow(setting.primary_window,{start:17*60+30,end:20*60+30}),
   parseWindow(setting.secondary_window,{start:10*60,end:12*60})
  ];
  const localParts=(date)=>{
   let timeZone=tz;
   try{new Intl.DateTimeFormat("en",{timeZone}).format(date);}catch(_){timeZone="Europe/Chisinau";}
   const parts=new Intl.DateTimeFormat("en-GB",{timeZone,hour:"2-digit",minute:"2-digit",year:"numeric",month:"2-digit",day:"2-digit",hourCycle:"h23"}).formatToParts(date);
   const out={};for(const part of parts)if(part.type!=="literal")out[part.type]=part.value;
   return {minute:Number(out.hour)*60+Number(out.minute),date:out.year+"-"+out.month+"-"+out.day};
  };
  const isInWindow=local=>windows.some(w=>local.minute>=w.start&&local.minute<=w.end);
  const nowLocal=localParts(new Date());
  if(!isInWindow(nowLocal))blockers.push("current_sending_window_closed");
  if(q?.planned_at){
   const plannedLocal=localParts(new Date(q.planned_at));
   if(!isInWindow(plannedLocal))blockers.push("planned_time_outside_window");
   if(plannedLocal.date<nowLocal.date)blockers.push("plan_expired");
  }
  if(v&&q&&v.last_activity_at&&new Date(v.last_activity_at)>new Date(q.prepared_at))blockers.push("visitor_activity_changed");
  if(!v||v.push_consent!==true||!v.consent_at)blockers.push("consent_missing");
  if(!v||v.status!=="active")blockers.push("visitor_inactive");
  if(!s||s.active!==true||!s.subscription)blockers.push("subscription_inactive_or_missing");
  if(v&&v.subscription_id!==a.subscription_id)blockers.push("subscription_mismatch");
  if(ev.length)blockers.push("lead_already_submitted");
  if(!a.message_title||!a.message_body)blockers.push("message_payload_incomplete");
  if(!Deno.env.get("VAPID_PUBLIC_KEY")||!Deno.env.get("VAPID_PRIVATE_KEY"))blockers.push("vapid_missing");
  if(Deno.env.get("VALMEX_AUTO_TRACKER_SENDING")!=="true")blockers.push("sender_feature_flag_off");
  if(blockers.length)return respond(200,{ok:true,attempt_id:a.id,blocked:true,blockers,real_push_sent:false});
  const claimRes=await fetch(url+"/rest/v1/rpc/valmex_auto_tracker_sender_atomic_claim",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_attempt:a.id})});
  if(!claimRes.ok)throw new Error("atomic_claim_failed");
  const atomic=await claimRes.json();
  if(!atomic.ok)return respond(409,{ok:false,attempt_id:a.id,blocked:true,blockers:[atomic.reason||"atomic_claim_blocked"],real_push_sent:false});
  webpush.setVapidDetails("mailto:Valmex.md@gmail.com",Deno.env.get("VAPID_PUBLIC_KEY"),Deno.env.get("VAPID_PRIVATE_KEY"));
  const payload=JSON.stringify({title:a.message_title,body:a.message_body,image:a.asset_url||"https://valmex.md/android-chrome-192x192.png",icon:"https://valmex.md/images/logo/file_00000000fc0071f49163a60f6883bf9b.png?v=20261203-brand1",badge:"https://valmex.md/favicon-96x96.png",url:a.target_url||"https://valmex.md/",attempt_id:a.id,actions:[{action:"open",title:"Vezi proiectul"}]});
  try{
   await webpush.sendNotification(s.subscription,payload);
   const sentAt=new Date().toISOString();
   await patch("valmex_auto_tracker_send_history?attempt_id=eq."+encodeURIComponent(a.id),{send_status:"sent",sent_at:sentAt});
   await patch("valmex_auto_tracker_delivery_attempts?id=eq."+encodeURIComponent(a.id),{status:"sent",sent_at:sentAt,updated_at:sentAt});
   await patch("valmex_auto_tracker_preparation_queue?id=eq."+encodeURIComponent(q.id),{queue_status:"reviewed"});
   return respond(200,{ok:true,attempt_id:a.id,status:"sent",real_push_sent:true});
  }catch(e){
   const st=e?.statusCode;
   if(st===404||st===410){
    await patch("valmex_native_push_subscriptions?id=eq."+encodeURIComponent(s.id),{active:false});
    await patch("valmex_auto_tracker_send_history?attempt_id=eq."+encodeURIComponent(a.id),{send_status:"failed"});
    await patch("valmex_auto_tracker_delivery_attempts?id=eq."+encodeURIComponent(a.id),{status:"failed",failure_code:"subscription_expired",updated_at:new Date().toISOString()});
    return respond(502,{ok:false,attempt_id:a.id,status:"failed",failure_code:"subscription_expired",real_push_sent:false});
   }
   await patch("valmex_auto_tracker_delivery_attempts?id=eq."+encodeURIComponent(a.id),{status:"delivery_unknown",failure_code:"delivery_unknown",updated_at:new Date().toISOString()});
   return respond(502,{ok:false,attempt_id:a.id,status:"delivery_unknown",real_push_sent:null,manual_reconciliation_required:true});
  }
 }catch(e){return respond(500,{error:String(e),real_push_sent:false});}
});