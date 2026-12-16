create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.areas(id) on delete restrict,
  platform text not null check (platform in ('instagram','x')),
  account_url text not null check (char_length(btrim(account_url)) between 8 and 2048),
  follower_count integer not null default 0 check (follower_count >= 0 and follower_count <= 1000000000),
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists social_accounts_area_created_idx on public.social_accounts(area_id, created_at desc);
create index if not exists social_accounts_created_at_idx on public.social_accounts(created_at desc);
alter table public.social_accounts enable row level security;
revoke all on table public.social_accounts from anon, authenticated;
grant all on table public.social_accounts to service_role;
comment on table public.social_accounts is 'فهرست اکانت‌های اینستاگرام و ایکس در سامانه راهبرد شوشتر';