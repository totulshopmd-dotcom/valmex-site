import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
const json=(body:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store",...headers}});
function corsFor(req:Request){const origin=req.headers.get("origin")||"";const allow=origin==="https://valmex.md"||origin==="https://www.valmex.md"||origin==="http://localhost";return {"Access-Control-Allow-Origin":allow?origin:"https://valmex.md","Vary":"Origin","Access-Control-Allow-Headers":"content-type,authorization,apikey,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Max-Age":"86400"};}
function publicUrl(value:unknown,fallback:string,strictHost=false):string{
  const raw=String(value||fallback).trim();
  const u=new URL(raw);
  if(u.protocol!=="https:")throw new Error("Toate linkurile notificării trebuie să folosească HTTPS.");
  if(strictHost&&!["valmex.md","www.valmex.md"].includes(u.hostname))throw new Error("Pagina de destinație trebuie să fie pe valmex.md.");
  return u.href;
}
Deno.serve(async(req:Request)=>{
  const cors=corsFor(req);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return json({error:"Method not allowed"},405,cors);
  try{
    const auth=req.headers.get("authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
    if(!jwt)return json({error:"Autentificare necesară."},401,cors);
    const supabaseUrl=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!supabaseUrl||!serviceKey)throw new Error("Configurarea serverului lipsește.");
    const userRes=await fetch(supabaseUrl+"/auth/v1/user",{headers:{apikey:serviceKey,Authorization:"Bearer "+jwt}});
    if(!userRes.ok)return json({error:"Sesiune nevalidă."},401,cors);
    const user=await userRes.json();
    const profileRes=await fetch(supabaseUrl+"/rest/v1/profiles?id=eq."+encodeURIComponent(user.id)+"&select=role,active",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey}});
    if(!profileRes.ok)throw new Error("Verificarea administratorului a eșuat.");
    const profiles=await profileRes.json(),profile=profiles[0];
    if(!profile||profile.active!==true||!["admin","administrator"].includes(String(profile.role||"").toLowerCase()))return json({error:"Acces rezervat administratorului."},403,cors);

    const input=await req.json().catch(()=>({}));
    const title=String(input.title||"VALMEX · Acoperișuri și fațade").trim();
    const body=String(input.body||"Descoperă soluțiile VALMEX pentru casa ta.").trim();
    if(!title||title.length>60||!body||body.length>180)return json({error:"Titlul trebuie să aibă 1–60 caractere, iar mesajul 1–180 caractere."},400,cors);
    const target=publicUrl(input.url,"https://valmex.md/",true);
    const image=publicUrl(input.image,"https://valmex.md/images/push-notifications/push-general.webp",true);
    const icon="https://valmex.md/favicon-96x96.png?v=20261203-pwa-icon";
    const badge="https://valmex.md/native-push/notification-badge.svg?v=20261203-roofbadge1";
    const pub=Deno.env.get("VAPID_PUBLIC_KEY"),priv=Deno.env.get("VAPID_PRIVATE_KEY");
    if(!pub||!priv)throw new Error("Cheile VAPID nu sunt configurate.");
    webpush.setVapidDetails("mailto:Valmex.md@gmail.com",pub,priv);

    const db=await fetch(supabaseUrl+"/rest/v1/valmex_native_push_subscriptions?active=eq.true&select=id,subscription",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey}});
    if(!db.ok)throw new Error("Nu s-au putut încărca abonații.");
    const rows=await db.json();
    if(!rows.length)return json({ok:false,message:"Nu există abonamente active.",eligible:0,sent:0,failed:0},404,cors);

    const payload=JSON.stringify({title,body,image,icon,badge,url:target,actions:[{action:"open",title:"Vezi proiectul"}]});
    const results=await Promise.all(rows.map(async(row:any)=>{
      try{await webpush.sendNotification(row.subscription,payload);return {ok:true};}
      catch(error){
        const status=(error as any)?.statusCode;
        if(status===404||status===410){
          await fetch(supabaseUrl+"/rest/v1/valmex_native_push_subscriptions?id=eq."+encodeURIComponent(row.id),{
            method:"PATCH",headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},
            body:JSON.stringify({active:false,updated_at:new Date().toISOString()})
          });
        }
        return {ok:false,status};
      }
    }));
    const sent=results.filter(x=>x.ok).length,failed=results.length-sent;
    return json({ok:true,eligible:rows.length,sent,failed,expired:results.filter(x=>x.status===404||x.status===410).length,target_url:target});
  }catch(error){
    console.error("VALMEX website Web Push failed:",error);
    return json({error:error instanceof Error?error.message:"Expedierea nu a reușit."},500,cors);
  }
});