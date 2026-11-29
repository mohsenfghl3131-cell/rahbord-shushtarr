-- Battalion reports module
create table if not exists public.battalion_posts (id uuid primary key default gen_random_uuid(), battalion_id text not null references public.battalions(id), title text not null, body text not null, image_path text, author_id uuid not null references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists battalion_posts_battalion_created_idx on public.battalion_posts(battalion_id,created_at desc);
alter table public.battalion_posts enable row level security;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('battalion-post-images','battalion-post-images',false,10485760,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
