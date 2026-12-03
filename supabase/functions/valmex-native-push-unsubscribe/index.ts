import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const allowedOrigins=new Set(["https://valmex.md","https://www.valmex.md"]);
const headersFor=(origin:string)=>({
  "Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"https://valmex.md",
  "Access-Control-Allow-Headers":"content-type",
  "Access-Control-Allow-Methods":"POST,OPTIONS",
  "Vary":"Origin",
  "Content-Type":"application/json",
  "Cache-Control":"no-store"
});
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("origin")||"",headers=headersFor(origin);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST")return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers});
  if(!allowedOrigins.has(origin))return new Response(JSON.stringify({error:"Origin not allowed"}),{status:403,headers});
  try{
    const body=await req.json().catch(()=>({}));
    const endpoint=String(body.endpoint||"").trim();
    if(!endpoint)return new Response(JSON.stringify({ok:true,deactivated:0}),{status:200,headers});
    const endpointUrl=new URL(endpoint);
    if(endpointUrl.protocol!=="https:")return new Response(JSON.stringify({error:"Invalid subscription endpoint"}),{status:400,headers});
    const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key)throw new Error("Server configuration missing");
    const response=await fetch(url+"/rest/v1/valmex_native_push_subscriptions?endpoint=eq."+encodeURIComponent(endpoint),{
      method:"PATCH",
      headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},
      body:JSON.stringify({active:false,updated_at:new Date().toISOString()})
    });
    if(!response.ok)throw new Error("Could not deactivate subscription");
    const rows=await response.json();
    return new Response(JSON.stringify({ok:true,deactivated:Array.isArray(rows)?rows.length:0}),{status:200,headers});
  }catch(error){
    console.error("VALMEX native push unsubscribe failed:",error);
    return new Response(JSON.stringify({error:"Could not deactivate subscription"}),{status:500,headers});
  }
});