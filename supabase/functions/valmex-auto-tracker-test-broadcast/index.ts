import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"https://valmex.md","Access-Control-Allow-Headers":"content-type,authorization,apikey,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  return new Response(JSON.stringify({
    ok:false,
    error:"legacy_broadcast_disabled",
    message:"Testarea în masă este dezactivată. Folosește testarea pe un singur dispozitiv din Auto Lead Tracker."
  }),{status:410,headers:cors});
});