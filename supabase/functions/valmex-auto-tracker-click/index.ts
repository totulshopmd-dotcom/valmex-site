import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const allowedOrigins=new Set(["https://valmex.md","https://www.valmex.md"]);
const json=(body:unknown,status=200,origin="")=>new Response(JSON.stringify(body),{
  status,
  headers:{
    "Content-Type":"application/json",
    "Cache-Control":"no-store",
    "Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"https://valmex.md",
    "Access-Control-Allow-Headers":"content-type",
    "Access-Control-Allow-Methods":"POST,OPTIONS",
    "Vary":"Origin"
  }
});
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("origin")||"";
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{
    "Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"https://valmex.md",
    "Access-Control-Allow-Headers":"content-type",
    "Access-Control-Allow-Methods":"POST,OPTIONS",
    "Vary":"Origin"
  }});
  if(req.method!=="POST")return json({error:"Method not allowed"},405,origin);
  if(origin&&!allowedOrigins.has(origin))return json({error:"Origin not allowed"},403,origin);
  try{
    const body=await req.json().catch(()=>({}));
    const attemptId=String(body.attempt_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(attemptId))return json({error:"Invalid attempt id"},400,origin);
    const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key)throw new Error("Server configuration missing");
    const response=await fetch(url+"/rest/v1/valmex_auto_tracker_send_history?attempt_id=eq."+encodeURIComponent(attemptId)+"&send_status=eq.sent&clicked_at=is.null",{
      method:"PATCH",
      headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=minimal"},
      body:JSON.stringify({clicked_at:new Date().toISOString()})
    });
    if(!response.ok)throw new Error("Could not record notification click");
    return json({ok:true},200,origin);
  }catch(error){
    console.error("VALMEX Auto Tracker click attribution failed:",error);
    return json({ok:false},500,origin);
  }
});