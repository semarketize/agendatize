
create table public.external_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null default 'Marketize',
  key_hash text not null unique,
  key_prefix text not null,
  scopes text[] not null default array['read:summary'],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.external_api_keys enable row level security;

create policy "owner manages own keys"
  on public.external_api_keys
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index idx_external_api_keys_user_id on public.external_api_keys(user_id);
create index idx_external_api_keys_key_hash on public.external_api_keys(key_hash);
