import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Headers":"content-type,authorization,apikey","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Content-Type":"application/json"};
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"";
 const allowed=origin==="https://valmex.md"||origin==="https://www.valmex.md";
 const headers={...cors,"Access-Control-Allow-Origin":origin==="https://www.valmex.md"?"https://www.valmex.md":"https://valmex.md"};
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"method"}),{status:405,headers});
 if(!allowed)return new Response(JSON.stringify({error:"origin"}),{status:403,headers});
 try{
  const auth=req.headers.get("authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!jwt||!url||!key)return new Response(JSON.stringify({error:"auth_required"}),{status:401,headers});
  const u=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+jwt}});
  if(!u.ok)return new Response(JSON.stringify({error:"invalid_session"}),{status:401,headers});
  const user=await u.json();
  const pr=await fetch(url+"/rest/v1/profiles?id=eq."+encodeURIComponent(user.id)+"&select=role,active",{headers:{apikey:key,Authorization:"Bearer "+key}});
  if(!pr.ok)throw new Error("profile lookup failed");
  const profiles=await pr.json(),profile=profiles[0];
  if(!profile||profile.active!==true||!["admin","administrator"].includes(String(profile.role||"").toLowerCase()))return new Response(JSON.stringify({error:"admin_only"}),{status:403,headers});
  const body=await req.json().catch(()=>({})),limit=Math.max(1,Math.min(50,Number(body.limit)||20));
  const mode=["reserve_test","guard_preview","claim_guarded"].includes(body.mode)?body.mode:"preview_only";
  const rpcName=mode==="reserve_test"?"valmex_auto_tracker_test_reserve":mode==="guard_preview"?"valmex_auto_tracker_delivery_guard":mode==="claim_guarded"?"valmex_auto_tracker_guard_claim":"valmex_auto_tracker_test_preview";
  const rpc=await fetch(url+"/rest/v1/rpc/"+rpcName,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_limit:Math.min(limit,mode==="claim_guarded"?20:50)})});
  if(!rpc.ok)throw new Error(mode+" rpc failed: "+await rpc.text());
  const data=await rpc.json();
  return new Response(JSON.stringify({ok:true,mode,real_push_sent:false,sending_enabled:false,items:data}),{headers});
 }catch(e){return new Response(JSON.stringify({error:String(e),real_push_sent:false,sending_enabled:false}),{status:500,headers});}
});