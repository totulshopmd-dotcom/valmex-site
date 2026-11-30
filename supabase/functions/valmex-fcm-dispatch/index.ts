import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const categories=["chat","lead","offer","form","task","project","system"];
const b64=(input:string)=>btoa(input).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
function base64url(data:Uint8Array){let s="";for(const b of data)s+=String.fromCharCode(b);return b64(s);}
async function signJwt(service:any){
 const now=Math.floor(Date.now()/1000),header={alg:"RS256",typ:"JWT"},claim={iss:service.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600};
 const enc=new TextEncoder(),input=enc.encode(base64url(enc.encode(JSON.stringify(header)))+"."+base64url(enc.encode(JSON.stringify(claim))));
 const pem=service.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
 const raw=Uint8Array.from(atob(pem),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey("pkcs8",raw,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,input));
 return new TextDecoder().decode(input)+"."+base64url(sig);
}
async function accessToken(service:any){
 const jwt=await signJwt(service);
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer,assertion:jwt})});
 /* Correct form uses assertion separately; rebuild body explicitly below if first request rejects. */
 if(!r.ok){const r2=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion="+encodeURIComponent(jwt)});if(!r2.ok)throw Error("OAuth token exchange failed");return (await r2.json()).access_token;}
 return (await r.json()).access_token;
}
Deno.serve(async(req)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const supabaseUrl=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),serviceRole=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),firebaseService=Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
 if(!supabaseUrl||!anon||!serviceRole||!firebaseService)return json({error:"Server configuration missing"},500);
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"Authorization required"},401);
 const userClient=createClient(supabaseUrl,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const {data:{user},error:userError}=await userClient.auth.getUser();if(userError||!user)return json({error:"Invalid session"},401);
 const admin=createClient(supabaseUrl,serviceRole,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:profileErr}=await admin.from("profiles").select("role,active").eq("id",user.id).single();
 if(profileErr||!profile?.active||!["admin","administrator"].includes(String(profile.role||"").toLowerCase()))return json({error:"Administrator authorization required"},403);
 let body:any;try{body=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 const category=String(body.category||"");if(!categories.includes(category))return json({error:"Invalid category"},400);
 const title=String(body.title||"VALMEX CRM").slice(0,120),message=String(body.body||"").slice(0,500),url=String(body.url||"/Crm/dashboard.html").slice(0,300);
 if(!message)return json({error:"Message required"},400);
 const {data:enabled,error:permErr}=await admin.from("crm_push_permissions").select("employee_id").eq("event_type",category).eq("enabled",true);
 if(permErr)return json({error:"Permission lookup failed"},500);
 const recipients=new Set((enabled||[]).map(x=>x.employee_id));
 const {data:admins}=await admin.from("profiles").select("id").eq("active",true).in("role",["admin","administrator"]);
 (admins||[]).forEach(x=>recipients.add(x.id));
 if(!recipients.size)return json({sent:0,recipients:0});
 const ids=[...recipients];
 const {data:devices,error:deviceErr}=await admin.from("crm_fcm_devices").select("user_id,fcm_token").eq("active",true).in("user_id",ids);
 if(deviceErr)return json({error:"Device lookup failed"},500);
 const service=JSON.parse(firebaseService);const token=await accessToken(service);
 let sent=0,failed=0;
 for(const device of devices||[]){
  const response=await fetch("https://fcm.googleapis.com/v1/projects/"+encodeURIComponent(service.project_id)+"/messages:send",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({message:{token:device.fcm_token,notification:{title,body:message},data:{title,body:message,url,category},webpush:{notification:{title,body:message,icon:"/android-chrome-192x192.png"},fcmOptions:{link:url}}}})});
  if(response.ok)sent++;else {failed++;const txt=await response.text();if(response.status===404||response.status===410)await admin.from("crm_fcm_devices").update({active:false}).eq("fcm_token",device.fcm_token);}
 }
 return json({sent,failed,recipients:ids.length,devices:devices?.length||0});
});