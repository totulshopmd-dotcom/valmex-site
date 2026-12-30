alter table public.crm_reminders
  drop constraint if exists crm_reminders_entity_type_check;

alter table public.crm_reminders
  add constraint crm_reminders_entity_type_check
  check (entity_type = any (array['client'::text, 'offer'::text, 'project'::text, 'form'::text, 'employee'::text, 'task'::text, 'general'::text]));
