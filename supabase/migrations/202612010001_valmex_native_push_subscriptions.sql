create table if not exists public.valmex_native_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 endpoint text not null unique,
 subscription jsonb not null,
 origin text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 active boolean not null default true
);
alter table public.valmex_native_push_subscriptions enable row level security;
revoke all on public.valmex_native_push_subscriptions from anon, authenticated;
grant all on public.valmex_native_push_subscriptions to service_role;