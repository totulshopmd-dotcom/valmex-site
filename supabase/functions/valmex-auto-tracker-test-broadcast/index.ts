import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
const cors={"Access-Control-Allow-Origin":"https://valmex.md","Access-Control-Allow-Headers":"content-type,authorization,apikey,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 const respond=(status,data)=>new Response(JSON.stringify(data),{status,headers:cors});
 if(req.method!=="POST")return respond(405,{error:"Method not allowed"});
 try{
  const auth=req.headers.get("authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!jwt)return respond(401,{error:"Autentificare necesară."});
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),pub=Deno.env.get("VAPID_PUBLIC_KEY"),priv=Deno.env.get("VAPID_PRIVATE_KEY");
  if(!url||!key||!pub||!priv)throw new Error("Configurarea serverului lipsește.");
  const userRes=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+jwt}});
  if(!userRes.ok)return respond(401,{error:"Sesiune nevalidă."});
  const user=await userRes.json();
  const profileRes=await fetch(url+"/rest/v1/profiles?id=eq."+encodeURIComponent(user.id)+"&select=role,active",{headers:{apikey:key,Authorization:"Bearer "+key}});
  if(!profileRes.ok)throw new Error("Verificarea administratorului a eșuat.");
  const profile=(await profileRes.json())[0];
  if(!profile||profile.active!==true||!["admin","administrator"].includes(String(profile.role||"").toLowerCase()))return respond(403,{error:"Acces rezervat administratorului."});
  const input=await req.json().catch(()=>({}));
  const title=String(input.title||"VALMEX · TEST NOTIFICARE").slice(0,60);
  const body=String(input.body||"TEST: verificăm afișarea logoului, imaginii publicitare și deschiderea linkului VALMEX.").slice(0,180);
  const target=String(input.url||"https://valmex.md/");
  const image=String(input.image||"https://valmex.md/images/push-notifications/push-general.webp");
  const icon=String(input.icon||"https://valmex.md/android-chrome-192x192.png");
  for(const raw of [target,image,icon]){const u=new URL(raw);if(u.protocol!=="https:")return respond(400,{error:"Linkurile trebuie să folosească HTTPS."});}
  const get=async(path)=>{const r=await fetch(url+"/rest/v1/"+path,{headers:{apikey:key,Authorization:"Bearer "+key}});if(!r.ok)throw new Error("Citirea datelor tracker a eșuat ("+r.status+").");return r.json();};
  const visitors=await get("valmex_auto_tracker_visitors?push_consent=eq.true&consent_at=not.is.null&status=eq.active&subscription_id=not.is.null&select=subscription_id&limit=1000");
  const ids=[...new Set(visitors.map(v=>v.subscription_id).filter(Boolean))];
  if(!ids.length)return respond(200,{ok:true,eligible:0,sent:0,failed:0,expired:0,message:"Nu există vizitatori activi cu acord Push în Auto Tracker."});
  webpush.setVapidDetails("mailto:Valmex.md@gmail.com",pub,priv);
  let sent=0,failed=0,expired=0;
  for(const id of ids){
   try{
    const rows=await get("valmex_native_push_subscriptions?id=eq."+encodeURIComponent(id)+"&active=eq.true&select=id,subscription");
    if(!rows.length){failed++;continue;}
    await webpush.sendNotification(rows[0].subscription,JSON.stringify({title,body,image,icon,badge:icon,url:target,actions:[{action:"open",title:"Deschide VALMEX"}]}));
    sent++;
   }catch(e){
    const status=e?.statusCode;
    if(status===404||status===410){
     expired++;
     await fetch(url+"/rest/v1/valmex_native_push_subscriptions?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({active:false})});
    }else failed++;
   }
  }
  return respond(200,{ok:true,eligible:ids.length,sent,failed,expired,image_sent:image,icon_sent:icon,target_url:target,message:"Testul a fost expediat cu imaginea publicitară, logoul VALMEX și linkul configurat."});
 }catch(e){return respond(500,{error:String(e)});}
});