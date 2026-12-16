-- Fix: Postgres regex repetition counts are limited to 255, so check the
-- length separately.
create or replace function public.passkey_add(
  p_id text, p_public_key text, p_transports text[], p_name text, p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_check jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  if exists (select 1 from public.profiles where id = v_uid and is_guest) then
    return jsonb_build_object('ok', false, 'error', 'guest_cannot_create');
  end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]+$' or length(p_id) not between 16 and 1400
     or p_public_key is null or p_public_key !~ '^[A-Za-z0-9_-]+$'
     or length(p_public_key) not between 20 and 2000 then
    return jsonb_build_object('ok', false, 'error', 'validation_failed');
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then
    return jsonb_build_object('ok', false, 'error', 'pin_format');
  end if;
  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;
  if (select count(*) from public.passkeys where user_id = v_uid) >= 10 then
    return jsonb_build_object('ok', false, 'error', 'passkey_limit');
  end if;
  insert into public.passkeys (id, user_id, public_key, transports, device_name)
  values (p_id, v_uid, p_public_key, coalesce(p_transports, '{}'), left(coalesce(p_name, ''), 60))
  on conflict (id) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'passkey_exists');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
