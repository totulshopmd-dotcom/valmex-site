-- Transfer determinist Chat VALMEX -> Oferte
create table if not exists public.chat_offer_intakes (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null unique references public.chat_conversations(id) on delete restrict,
  extracted_data jsonb not null default '{}'::jsonb,
  source_message_ids uuid[] not null default '{}'::uuid[],
  attachments jsonb not null default '[]'::jsonb,
  status text not null default 'de_verificat'
    check (status in ('de_verificat','in_pregatire','convertita','arhivata')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists chat_offer_intakes_status_created_idx
  on public.chat_offer_intakes(status, created_at desc);
alter table public.chat_offer_intakes enable row level security;
revoke all on table public.chat_offer_intakes from anon, authenticated;
