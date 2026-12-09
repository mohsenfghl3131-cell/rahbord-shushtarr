create table if not exists public.staff_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category_id uuid not null references public.categories(id),
  creator_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists staff_reports_creator_created_idx
  on public.staff_reports (creator_id, created_at desc);
create index if not exists staff_reports_category_created_idx
  on public.staff_reports (category_id, created_at desc);

alter table public.staff_reports enable row level security;
