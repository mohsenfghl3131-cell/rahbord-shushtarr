-- Apply profile and role-scope changes atomically to avoid partially updated permissions.
create or replace function public.admin_update_user_access(
  p_user_id uuid,
  p_actor_id uuid,
  p_patch jsonb,
  p_area_ids uuid[],
  p_group_ids uuid[],
  p_clear_commander_assignment boolean
) returns void
language plpgsql
set search_path = public
as $$
begin
  update public.profiles
  set
    is_active = coalesce((p_patch->>'is_active')::boolean, is_active),
    display_name = coalesce(nullif(p_patch->>'display_name', ''), display_name),
    role = coalesce(nullif(p_patch->>'role', ''), role),
    updated_at = now()
  where id = p_user_id;

  if not found then
    raise exception 'profile_not_found';
  end if;

  if p_area_ids is not null then
    delete from public.user_area_access where user_id = p_user_id;
    if cardinality(p_area_ids) > 0 then
      insert into public.user_area_access(user_id, area_id)
      select p_user_id, area_id from unnest(p_area_ids) as area_id;
    end if;
  end if;

  if p_group_ids is not null then
    delete from public.category_group_responsibles where user_id = p_user_id;
    if cardinality(p_group_ids) > 0 then
      insert into public.category_group_responsibles(user_id, group_id)
      select p_user_id, group_id from unnest(p_group_ids) as group_id;
    end if;
  end if;

  if p_clear_commander_assignment then
    delete from public.battalion_commander_assignments where user_id = p_user_id;
  end if;

  insert into public.audit_logs(user_id, action, entity_type, entity_id, metadata)
  values (
    p_actor_id,
    'user.update',
    'profile',
    p_user_id::text,
    p_patch || jsonb_build_object('area_ids', p_area_ids, 'group_ids', p_group_ids)
  );
end;
$$;

revoke all on function public.admin_update_user_access(uuid, uuid, jsonb, uuid[], uuid[], boolean) from public, anon, authenticated;
grant execute on function public.admin_update_user_access(uuid, uuid, jsonb, uuid[], uuid[], boolean) to service_role;
