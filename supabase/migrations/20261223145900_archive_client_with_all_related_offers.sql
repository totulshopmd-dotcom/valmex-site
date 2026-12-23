-- Archive clients together with every linked project and offer chain.
-- Previously archived standalone offers and projects are absorbed into the
-- client's archive group so restoring the client restores the complete history.

CREATE OR REPLACE FUNCTION public.archive_crm_record(p_type text, p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_count integer := 0;
  v_deleted_at timestamptz := now();
  v_projects integer := 0;
  v_offers integer := 0;
  v_notifications integer := 0;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'administrator' then
    raise exception 'Doar administratorul poate arhiva înregistrări.' using errcode = '42501';
  end if;

  if p_type = 'client' then
    update public.clients
      set deleted_at = v_deleted_at, deleted_by = auth.uid()
      where id = p_id and deleted_at is null;
    get diagnostics v_count = row_count;
    if v_count = 0 then
      raise exception 'Clientul nu există sau este deja arhivat.';
    end if;

    update public.projects
      set deleted_at = v_deleted_at, deleted_by = auth.uid()
      where client_id = p_id;
    get diagnostics v_projects = row_count;

    update public.quotations q
      set archived_is_current = case
            when q.deleted_at is null then q.is_current
            else coalesce(q.archived_is_current, q.is_current)
          end,
          archived_with_client = true,
          is_current = false,
          deleted_at = v_deleted_at,
          deleted_by = auth.uid(),
          updated_at = now()
      where q.client_id = p_id;
    get diagnostics v_offers = row_count;

    v_notifications := public.purge_crm_notifications_for_archived_record('client', p_id);
    return jsonb_build_object(
      'success', true, 'type', p_type, 'id', p_id,
      'archived_projects', v_projects,
      'archived_offers', v_offers,
      'removed_notifications', v_notifications
    );

  elsif p_type = 'project' then
    update public.projects
      set deleted_at = v_deleted_at, deleted_by = auth.uid()
      where id = p_id and deleted_at is null;
    get diagnostics v_count = row_count;
    if v_count = 0 then
      raise exception 'Înregistrarea nu există sau este deja arhivată.';
    end if;

    v_notifications := public.purge_crm_notifications_for_archived_record('project', p_id);
    return jsonb_build_object(
      'success', true, 'type', p_type, 'id', p_id,
      'removed_notifications', v_notifications
    );
  else
    raise exception 'Tip de înregistrare invalid.';
  end if;
end;
$function$;

REVOKE ALL ON FUNCTION public.archive_crm_record(text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_crm_record(text,uuid) TO authenticated;

-- Repair already-archived clients that were processed by the old incomplete
-- flow, which left their linked offers active and blocked permanent deletion.
update public.projects p
set deleted_at = c.deleted_at,
    deleted_by = coalesce(c.deleted_by, p.deleted_by)
from public.clients c
where p.client_id = c.id
  and c.deleted_at is not null
  and p.deleted_at is distinct from c.deleted_at;

update public.quotations q
set archived_is_current = case
      when q.deleted_at is null then q.is_current
      else coalesce(q.archived_is_current, q.is_current)
    end,
    archived_with_client = true,
    is_current = false,
    deleted_at = c.deleted_at,
    deleted_by = coalesce(c.deleted_by, q.deleted_by),
    updated_at = now()
from public.clients c
where q.client_id = c.id
  and c.deleted_at is not null
  and (
    q.deleted_at is distinct from c.deleted_at
    or q.archived_with_client is distinct from true
    or q.is_current is true
  );
