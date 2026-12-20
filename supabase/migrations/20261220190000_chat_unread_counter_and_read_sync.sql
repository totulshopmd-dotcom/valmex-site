-- Keep chat unread counters aligned with actual visitor messages and per-user read state.

create or replace function public.valmex_increment_chat_staff_unread()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.sender_type = 'visitor'
     and new.visibility = 'public'
     and new.deleted_at is null then
    update public.chat_conversations
       set staff_unread_count = coalesce(staff_unread_count, 0) + 1
     where id = new.conversation_id;
  end if;
  return new;
end;
$$;

revoke all on function public.valmex_increment_chat_staff_unread() from public, anon, authenticated;

drop trigger if exists trg_valmex_increment_chat_staff_unread on public.chat_messages;
create trigger trg_valmex_increment_chat_staff_unread
after insert on public.chat_messages
for each row
execute function public.valmex_increment_chat_staff_unread();

create or replace function public.valmex_mark_chat_messages_read(
  p_conversation_id uuid,
  p_message_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_unread integer := 0;
begin
  perform 1
    from public.chat_conversations
   where id = p_conversation_id
   for update;

  if not found then
    raise exception 'Conversația nu a fost găsită.';
  end if;

  update public.chat_messages
     set read_at = coalesce(read_at, now())
   where conversation_id = p_conversation_id
     and id = any(coalesce(p_message_ids, array[]::uuid[]))
     and sender_type = 'visitor'
     and visibility = 'public'
     and deleted_at is null
     and read_at is null;

  select count(*)::integer
    into v_unread
    from public.chat_messages
   where conversation_id = p_conversation_id
     and sender_type = 'visitor'
     and visibility = 'public'
     and deleted_at is null
     and read_at is null;

  update public.chat_conversations
     set staff_unread_count = v_unread
   where id = p_conversation_id;

  return v_unread;
end;
$$;

revoke all on function public.valmex_mark_chat_messages_read(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.valmex_mark_chat_messages_read(uuid, uuid[]) to service_role;

-- Historical conversations already showing zero unread are considered read.
update public.chat_messages m
   set read_at = coalesce(m.read_at, now())
  from public.chat_conversations c
 where c.id = m.conversation_id
   and coalesce(c.staff_unread_count, 0) = 0
   and m.sender_type = 'visitor'
   and m.visibility = 'public'
   and m.deleted_at is null
   and m.read_at is null;
