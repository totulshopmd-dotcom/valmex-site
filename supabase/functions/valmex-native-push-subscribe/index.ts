import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"https://valmex.md","Access-Control-Allow-Headers":"content-type,apikey,authorization","Access-Control-Allow-Methods":"POST,OPTIONS"};
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
 try{
  const body=await req.json();const sub=body.subscription;const origin=body.origin;
  if(origin!=="https://valmex.md"&&origin!=="https://www.valmex.md")return new Response("Invalid origin",{status:403,headers:cors});
  if(!sub?.endpoint||!sub?.keys?.p256dh||!sub?.keys?.auth)return new Response("Invalid subscription",{status:400,headers:cors});
  const endpoint=sub.endpoint;if(!endpoint.startsWith("https://"))return new Response("Invalid endpoint",{status:400,headers:cors});
  const url=Deno.env.get("SUPABASE_URL");const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)throw new Error("Server configuration missing");
  const r=await fetch(url+"/rest/v1/valmex_native_push_subscriptions",{method:"POST",headers:{"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json","Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({endpoint,subscription:sub,origin,active:true,updated_at:new Date().toISOString()})});
  if(!r.ok)throw new Error("DB write failed "+r.status);
  return new Response(JSON.stringify({ok:true}),{status:200,headers:{...cors,"Content-Type":"application/json"}});
 }catch(e){return new Response(JSON.stringify({error:String(e)}),{status:500,headers:{...cors,"Content-Type":"application/json"}})}
});