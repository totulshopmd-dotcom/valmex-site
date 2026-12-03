import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
const cors={"Access-Control-Allow-Origin":"https://valmex.md","Access-Control-Allow-Headers":"content-type,authorization,apikey,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  try{
    const auth=req.headers.get("authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
    if(!jwt)return json({error:"Autentificare necesară."},401);
    const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const pub=Deno.env.get("VAPID_PUBLIC_KEY"),priv=Deno.env.get("VAPID_PRIVATE_KEY");
    if(!url||!key||!pub||!priv)throw new Error("Configurarea serverului lipsește.");
    const userRes=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+jwt}});
    if(!userRes.ok)return json({error:"Sesiune nevalidă."},401);
    const user=await userRes.json();
    const profileRes=await fetch(url+"/rest/v1/profiles?id=eq."+encodeURIComponent(user.id)+"&select=role,active",{headers:{apikey:key,Authorization:"Bearer "+key}});
    if(!profileRes.ok)throw new Error("Verificarea administratorului a eșuat.");
    const profiles=await profileRes.json(),profile=profiles[0];
    if(!profile||profile.active!==true||!["admin","administrator"].includes(String(profile.role||"").toLowerCase()))return json({error:"Acces rezervat administratorului."},403);

    const input=await req.json(),id=String(input.subscription_id||"");
    const title=String(input.title||"VALMEX · Test notificare").trim();
    const body=String(input.body||"Notificările browserului sunt conectate corect.").trim();
    if(!id)return json({error:"subscription_id obligatoriu."},400);
    if(!title||title.length>60||!body||body.length>180)return json({error:"Titlul trebuie să aibă 1–60 caractere, iar mesajul 1–180 caractere."},400);
    const target=new URL(String(input.url||"https://valmex.md/"));
    if(target.protocol!=="https:"||!["valmex.md","www.valmex.md"].includes(target.hostname))return json({error:"Linkul de destinație trebuie să fie pe valmex.md și să folosească HTTPS."},400);
    const image=new URL(String(input.image||"https://valmex.md/images/push-notifications/push-general.webp"));
    if(image.protocol!=="https:")return json({error:"Imaginea trebuie să folosească HTTPS."},400);

    const db=await fetch(url+"/rest/v1/valmex_native_push_subscriptions?id=eq."+encodeURIComponent(id)+"&active=eq.true&select=id,subscription",{headers:{apikey:key,Authorization:"Bearer "+key}});
    if(!db.ok)throw new Error("Abonamentul nu a putut fi verificat.");
    const rows=await db.json();
    if(rows.length!==1)return json({error:"Abonamentul nu este activ sau nu a fost găsit."},404);
    const linked=await fetch(url+"/rest/v1/valmex_auto_tracker_visitors?subscription_id=eq."+encodeURIComponent(id)+"&status=eq.active&push_consent=eq.true&consent_at=not.is.null&select=id&limit=1",{headers:{apikey:key,Authorization:"Bearer "+key}});
    if(!linked.ok)throw new Error("Acordul vizitatorului nu a putut fi verificat.");
    const linkedRows=await linked.json();
    if(!linkedRows.length)return json({error:"Testul este permis numai pentru un dispozitiv asociat unui vizitator Auto Tracker activ, cu acord Push valid."},403);
    webpush.setVapidDetails("mailto:Valmex.md@gmail.com",pub,priv);
    const payload=JSON.stringify({
      title,body,image:image.href,
      icon:"https://valmex.md/favicon-96x96.png?v=20261203-pwa-icon",
      badge:"https://valmex.md/native-push/notification-badge.svg?v=20261203-roofbadge1",
      url:target.href,actions:[{action:"open",title:"Deschide VALMEX"}]
    });
    try{
      await webpush.sendNotification(rows[0].subscription,payload);
      return json({ok:true,message:"Notificarea de test a fost trimisă către un singur abonament selectat."});
    }catch(error){
      const status=(error as any)?.statusCode;
      if(status===404||status===410)await fetch(url+"/rest/v1/valmex_native_push_subscriptions?id=eq."+encodeURIComponent(id),{
        method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
        body:JSON.stringify({active:false,updated_at:new Date().toISOString()})
      });
      return json({ok:false,error:"Livrarea notificării a eșuat.",status},502);
    }
  }catch(error){
    console.error("VALMEX single-device Web Push test failed:",error);
    return json({error:error instanceof Error?error.message:"Testul nu a reușit."},500);
  }
});