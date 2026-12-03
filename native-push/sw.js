self.addEventListener('push',event=>{
 let data={};
 try{data=event.data?event.data.json():{}}catch(_){data={body:event.data?.text()}}
 const title=data.title||'VALMEX';
 const options={
  body:data.body||'Notificare VALMEX',
  icon:data.icon||'/favicon-96x96.png',
  badge:data.badge||'/native-push/notification-badge.svg?v=20261203-roofbadge1',
  image:data.image,
  tag:data.tag||data.attempt_id||'valmex-web-push',
  renotify:false,
  data:{url:data.url||'https://valmex.md/',attempt_id:data.attempt_id||''},
  actions:data.actions||[]
 };
 event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const data=event.notification.data||{},url=data.url||'https://valmex.md/';
 event.waitUntil((async()=>{
  const tasks=[];
  if(data.attempt_id)tasks.push(fetch('https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-auto-tracker-click',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attempt_id:data.attempt_id})
  }).catch(()=>null));
  tasks.push((async()=>{
   const list=await clients.matchAll({type:'window',includeUncontrolled:true});
   const existing=list.find(client=>{
    try{
     const current=new URL(client.url);
     return current.origin===self.location.origin&&!current.pathname.startsWith('/Crm/');
    }catch(_){return false;}
   });
   if(existing){
    if('navigate'in existing)await existing.navigate(url);
    return existing.focus();
   }
   return clients.openWindow(url);
  })());
  await Promise.all(tasks);
 })());
});