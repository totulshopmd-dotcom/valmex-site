-- Fallback notification path: ensure visitor chat messages create CRM feed entries.
create or replace function public.crm_notify_new_visitor_chat_message()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  v_assigned uuid;
  v_name text;
  v_recipients uuid[];
begin
  if new.sender_type <> 'visitor' or new.visibility <> 'public' then return new; end if;
  select assigned_to,visitor_name into v_assigned,v_name from public.chat_conversations where id=new.conversation_id;
  if v_assigned is not null then
    v_recipients:=array[v_assigned];
  else
    select array_agg(id) into v_recipients from public.profiles where active=true and role='administrator';
  end if;
  if coalesce(array_length(v_recipients,1),0)=0 then return new; end if;
  insert into public.crm_notifications(recipient_id,event_key,event_type,title,body,target_url,payload,dedupe_key)
  select p.id,'message-'||new.id::text,'chat','Mesaj nou în chat VALMEX',
    coalesce(nullif(v_name,''),'Vizitator')||': '||left(new.body,160),
    'https://valmex.md/Crm/chat.html',
    jsonb_build_object('conversation_id',new.conversation_id,'message_id',new.id),
    'chat:message-'||new.id::text||':'||p.id::text
  from public.profiles p
  where p.id=any(v_recipients) and p.active=true
    and coalesce((select pref.chat from public.crm_notification_preferences pref where pref.user_id=p.id),true)=true
  on conflict(recipient_id,dedupe_key) do nothing;
  return new;
end $$;
drop trigger if exists trg_crm_notify_visitor_chat_message on public.chat_messages;
create trigger trg_crm_notify_visitor_chat_message
after insert on public.chat_messages
for each row execute function public.crm_notify_new_visitor_chat_message();
