create table if not exists public.neighborhood_media (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.areas(id) on delete restrict,
  media_name text not null check (char_length(btrim(media_name)) between 2 and 160),
  media_url text not null check (char_length(btrim(media_url)) between 8 and 2048),
  platform text not null check (platform in ('instagram','telegram','whatsapp','eitaa','rubika','bale','aparat','website','other')),
  member_count integer not null default 0 check (member_count >= 0 and member_count <= 100000000),
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists neighborhood_media_area_created_idx
  on public.neighborhood_media(area_id, created_at desc);
create index if not exists neighborhood_media_created_at_idx
  on public.neighborhood_media(created_at desc);
alter table public.neighborhood_media enable row level security;
revoke all on table public.neighborhood_media from anon, authenticated;
grant all on table public.neighborhood_media to service_role;
comment on table public.neighborhood_media is 'فهرست رسانه‌های محله در سامانه راهبرد شوشتر';