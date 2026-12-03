import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const URL=Deno.env.get("SUPABASE_URL")!,KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const allowed=new Set(["page_view","category_view","repeat_visit","project_view","calculator_use","form_open","finance_view","request_start","chat_start","lead_submit"]);
const segMap:Record<string,string>={"acoperis":"acoperis","acoperis-rate":"acoperis_rate","acoperis_rate":"acoperis_rate","fatada":"fatada","fatada-rate":"fatada_rate","fatada_rate":"fatada_rate","amk":"amk","garduri-porti":"garduri_porti","garduri_porti":"garduri_porti","pavaje":"pavaje","exterior-complet":"exterior_complet","exterior_complet":"exterior_complet","general":"general"};
const weights:Record<string,number>={page_view:1,category_view:1,repeat_visit:2,project_view:2,calculator_use:5,form_open:5,finance_view:6,request_start:10,chat_start:5};
const cooldown:Record<string,number>={page_view:30,category_view:30,repeat_visit:720,project_view:120,calculator_use:60,form_open:60,finance_view:120,request_start:60,chat_start:60,lead_submit:0};
const headers={"content-type":"application/json","access-control-allow-origin":"https://valmex.md","access-control-allow-headers":"content-type","access-control-allow-methods":"POST,OPTIONS","vary":"Origin"};
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"",trusted=origin==="https://valmex.md"||origin==="https://www.valmex.md";
 if(req.method==="OPTIONS")return new Response("ok",{headers:{...headers,"access-control-allow-origin":origin||"https://valmex.md"}});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"method"}),{status:405,headers});
 if(!trusted)return new Response(JSON.stringify({error:"origin"}),{status:403,headers});
 try{
 const b=await req.json(),key=String(b.visitor_key||""),segment=segMap[String(b.segment_key||"general")],event=String(b.event_key||"");
 if(!/^[a-f0-9-]{36}$/i.test(key)||!allowed.has(event)||!segment||b.consent!==true)return new Response(JSON.stringify({error:"invalid"}),{status:400,headers});
 const rest=(path:string,method:string,body?:unknown)=>fetch(URL+"/rest/v1/"+path,{method,headers:{apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json",Prefer:"return=representation"},body:body?JSON.stringify(body):undefined});
 const now=new Date();
 const vr=await rest("valmex_auto_tracker_visitors?visitor_key=eq."+encodeURIComponent(key),"GET");if(!vr.ok)throw new Error("visitor lookup failed");const vd=await vr.json();let visitor=vd?.[0];
 if(!visitor){const cr=await rest("valmex_auto_tracker_visitors","POST",{visitor_key:key,push_consent:false,consent_at:now.toISOString(),status:"active"});if(!cr.ok)throw new Error("visitor creation failed");const c=await cr.json();visitor=c?.[0];}
 if(!visitor?.id)throw new Error("visitor creation failed");
 if(event==="lead_submit"){
 const er=await rest("valmex_auto_tracker_events","POST",{visitor_id:visitor.id,visitor_key:key,event_key:event,segment_key:segment,source_url:String(b.source_url||"").slice(0,500),metadata:{path:String(b.path||"").slice(0,200)},occurred_at:now.toISOString()});if(!er.ok)throw new Error("lead event insert failed");
 const upd=await rest("valmex_auto_tracker_visitors?id=eq."+visitor.id,"PATCH",{status:"converted",last_activity_at:now.toISOString(),updated_at:now.toISOString()});if(!upd.ok)throw new Error("visitor conversion update failed");
 return new Response(JSON.stringify({ok:true,converted:true}),{headers});
 }
 if(visitor.status==="converted"||visitor.status==="excluded")return new Response(JSON.stringify({ok:true,excluded:true}),{headers});
 const cutoff=new Date(now.getTime()-cooldown[event]*60000).toISOString();
 const recent=await rest("valmex_auto_tracker_events?visitor_key=eq."+encodeURIComponent(key)+"&event_key=eq."+encodeURIComponent(event)+"&segment_key=eq."+encodeURIComponent(segment)+"&occurred_at=gte."+encodeURIComponent(cutoff)+"&select=id&limit=1","GET");
 if(!recent.ok)throw new Error("rate check failed");const rd=await recent.json();if(rd?.length)return new Response(JSON.stringify({ok:true,limited:true}),{headers});
 const score=weights[event];
 const er=await rest("valmex_auto_tracker_events","POST",{visitor_id:visitor.id,visitor_key:key,event_key:event,segment_key:segment,source_url:String(b.source_url||"").slice(0,500),metadata:{path:String(b.path||"").slice(0,200)},occurred_at:now.toISOString()});if(!er.ok)throw new Error("event insert failed");
 const sr=await rest("valmex_auto_tracker_segments?visitor_id=eq."+visitor.id+"&segment_key=eq."+segment,"GET");if(!sr.ok)throw new Error("segment lookup failed");const sd=await sr.json();
 if(sd?.length){const p=await rest("valmex_auto_tracker_segments?id=eq."+sd[0].id,"PATCH",{score:sd[0].score+score,last_signal_at:now.toISOString(),active:true});if(!p.ok)throw new Error("segment update failed");}
 else {const p=await rest("valmex_auto_tracker_segments","POST",{visitor_id:visitor.id,segment_key:segment,score,last_signal_at:now.toISOString(),active:true});if(!p.ok)throw new Error("segment insert failed");}
 const up=await rest("valmex_auto_tracker_visitors?id=eq."+visitor.id,"PATCH",{score:(visitor.score||0)+score,last_activity_at:now.toISOString(),updated_at:now.toISOString()});if(!up.ok)throw new Error("visitor update failed");
 return new Response(JSON.stringify({ok:true}),{headers});
 }catch(e){return new Response(JSON.stringify({error:String(e)}),{status:500,headers});}
});