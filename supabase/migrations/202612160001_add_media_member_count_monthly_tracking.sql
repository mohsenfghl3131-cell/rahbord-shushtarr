alter table public.neighborhood_media
  add column if not exists member_count_updated_at timestamptz not null default now();

comment on column public.neighborhood_media.member_count_updated_at is
  'زمان آخرین تأیید/به‌روزرسانی تعداد اعضای رسانه';
