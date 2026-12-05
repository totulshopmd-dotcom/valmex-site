alter table public.quotations add column if not exists payment_schedule jsonb not null default '[]'::jsonb;
comment on column public.quotations.payment_schedule is 'Graficul de achitare convenit cu beneficiarul, folosit automat la generarea contractului.';
