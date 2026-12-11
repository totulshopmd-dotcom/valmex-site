-- Complete Realtime publication for all project and quotation detail panels.
do $function$
declare
  table_name text;
begin
  foreach table_name in array array[
    'interventions',
    'quotation_items',
    'quotation_projects'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables pt
      where pt.pubname = 'supabase_realtime'
        and pt.schemaname = 'public'
        and pt.tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end;
$function$;
