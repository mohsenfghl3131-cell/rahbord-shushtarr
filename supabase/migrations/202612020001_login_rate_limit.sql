-- Login abuse protection: 8 attempts per identifier/IP in a rolling 15-minute window.
create table if not exists public.login_rate_limits (
  key_hash text primary key check (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0),
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.login_rate_limits enable row level security;
revoke all on table public.login_rate_limits from anon, authenticated;
grant all on table public.login_rate_limits to service_role;

create or replace function public.consume_login_rate_limit(
  p_key_hash text,
  p_max_attempts integer default 8,
  p_window_seconds integer default 900
) returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_attempts integer;
  v_blocked_until timestamptz;
begin
  if p_key_hash is null or p_key_hash !~ '^[a-f0-9]{64}$'
     or p_max_attempts < 1 or p_window_seconds < 1 then
    return false;
  end if;

  insert into public.login_rate_limits(key_hash, window_started_at, attempts, blocked_until, updated_at)
  values (p_key_hash, now(), 1, null, now())
  on conflict (key_hash) do update set
    attempts = case
      when public.login_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
      else public.login_rate_limits.attempts + 1
    end,
    window_started_at = case
      when public.login_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
      else public.login_rate_limits.window_started_at
    end,
    blocked_until = case
      when public.login_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then null
      when public.login_rate_limits.attempts + 1 >= p_max_attempts then now() + make_interval(secs => p_window_seconds)
      else public.login_rate_limits.blocked_until
    end,
    updated_at = now()
  returning attempts, blocked_until into v_attempts, v_blocked_until;

  return v_attempts < p_max_attempts and (v_blocked_until is null or v_blocked_until <= now());
end;
$$;

create or replace function public.reset_login_rate_limit(p_key_hash text)
returns void
language plpgsql
set search_path = public
as $$
begin
  if p_key_hash is not null and p_key_hash ~ '^[a-f0-9]{64}$' then
    delete from public.login_rate_limits where key_hash = p_key_hash;
  end if;
end;
$$;

revoke all on function public.consume_login_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.reset_login_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_login_rate_limit(text, integer, integer) to service_role;
grant execute on function public.reset_login_rate_limit(text) to service_role;
