-- Public project information is stored separately from private project/client details.
-- Only administrators may manage publication and client-consent confirmation.

alter table public.projects
  add column if not exists portfolio_public_enabled boolean not null default false,
  add column if not exists portfolio_client_consent_confirmed boolean not null default false,
  add column if not exists portfolio_public_title text,
  add column if not exists portfolio_public_category text,
  add column if not exists portfolio_public_location text,
  add column if not exists portfolio_public_description text,
  add column if not exists portfolio_public_reviewed_at timestamptz,
  add column if not exists portfolio_public_reviewed_by uuid;

create index if not exists projects_public_portfolio_idx
  on public.projects (created_at desc)
  where portfolio_public_enabled = true
    and portfolio_client_consent_confirmed = true
    and status = 'finalizat'
    and deleted_at is null;

create or replace function public.enforce_project_public_portfolio()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_is_admin boolean := (select public.current_user_role()) = 'administrator';
  v_public_fields_changed boolean := false;
  v_force_unpublish boolean := false;
begin
  if tg_op = 'INSERT' then
    -- Projects are never published automatically when they are created.
    new.portfolio_public_enabled := false;
    new.portfolio_client_consent_confirmed := false;
    new.portfolio_public_title := null;
    new.portfolio_public_category := null;
    new.portfolio_public_location := null;
    new.portfolio_public_description := null;
    new.portfolio_public_reviewed_at := null;
    new.portfolio_public_reviewed_by := null;
    return new;
  end if;

  if new.portfolio_public_reviewed_at is distinct from old.portfolio_public_reviewed_at
     or new.portfolio_public_reviewed_by is distinct from old.portfolio_public_reviewed_by then
    raise exception 'Metadatele aprobării publicării sunt administrate automat.';
  end if;

  v_public_fields_changed :=
       new.portfolio_public_enabled is distinct from old.portfolio_public_enabled
    or new.portfolio_client_consent_confirmed is distinct from old.portfolio_client_consent_confirmed
    or new.portfolio_public_title is distinct from old.portfolio_public_title
    or new.portfolio_public_category is distinct from old.portfolio_public_category
    or new.portfolio_public_location is distinct from old.portfolio_public_location
    or new.portfolio_public_description is distinct from old.portfolio_public_description;

  if v_public_fields_changed and not v_is_admin then
    raise exception 'Doar administratorul poate pregăti sau publica un proiect în portofoliul public.';
  end if;

  if not new.portfolio_client_consent_confirmed
     or new.status <> 'finalizat'
     or nullif(btrim(coalesce(new.portfolio_public_title, '')), '') is null
     or nullif(btrim(coalesce(new.portfolio_public_category, '')), '') is null
     or nullif(btrim(coalesce(new.portfolio_public_location, '')), '') is null
     or nullif(btrim(coalesce(new.portfolio_public_description, '')), '') is null then
    v_force_unpublish := true;
  end if;

  -- If an already published project loses consent or leaves the completed status,
  -- unpublish it automatically rather than blocking the operational status update.
  if old.portfolio_public_enabled and v_force_unpublish then
    new.portfolio_public_enabled := false;
    v_public_fields_changed := true;
  end if;

  if new.portfolio_public_enabled then
    if v_force_unpublish then
      raise exception 'Publicarea cere acordul clientului confirmat, proiect finalizat, titlu public, categorie, localitate și descriere.';
    end if;

    if new.portfolio_public_category not in ('acoperisuri','fatade','amk','pavaje','garduri','altele') then
      raise exception 'Categoria publică selectată nu este validă.';
    end if;

    if char_length(btrim(new.portfolio_public_title)) > 90
       or char_length(btrim(new.portfolio_public_location)) > 80
       or char_length(btrim(new.portfolio_public_description)) > 360 then
      raise exception 'Unul dintre câmpurile publice depășește lungimea permisă.';
    end if;

    if not exists (
      select 1
      from public.project_photos ph
      where ph.project_id = new.id
        and ph.approved_for_portfolio = true
        and ph.is_archived = false
        and ph.photo_category <> 'problema'
        and left(btrim(coalesce(ph.stage, '')), 1) <> '!'
        and ph.storage_path is not null
    ) then
      raise exception 'Proiectul nu poate fi publicat fără cel puțin o fotografie aprobată pentru portofoliu.';
    end if;
  end if;

  if v_public_fields_changed then
    new.portfolio_public_reviewed_at := now();
    new.portfolio_public_reviewed_by := (select auth.uid());
  end if;

  return new;
end;
$function$;

drop trigger if exists enforce_project_public_portfolio
  on public.projects;

create trigger enforce_project_public_portfolio
before insert or update of
  portfolio_public_enabled,
  portfolio_client_consent_confirmed,
  portfolio_public_title,
  portfolio_public_category,
  portfolio_public_location,
  portfolio_public_description,
  portfolio_public_reviewed_at,
  portfolio_public_reviewed_by,
  status
on public.projects
for each row
execute function public.enforce_project_public_portfolio();
