-- Face ID / fingerprint (passkeys) as a faster way to approve, with the PIN kept
-- as the fallback. The phone checks the face or finger; the Vercel server checks
-- the passkey signature, then tells the database with a 60-second HMAC token
-- signed by a secret that only the server and the database know.

-- 1. Saved passkeys (public keys only; the private key never leaves the phone).
create table public.passkeys (
  id text primary key,                         -- credential id, base64url
  user_id uuid not null references auth.users (id) on delete cascade,
  public_key text not null,                    -- COSE public key, base64url
  counter bigint not null default 0,
  transports text[] not null default '{}',
  device_name text not null default '',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index passkeys_user_idx on public.passkeys (user_id);
alter table public.passkeys enable row level security;
create policy "read own passkeys" on public.passkeys
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.passkeys from anon, authenticated;

-- 2. The shared secret, kept encrypted in Supabase Vault.
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'wasl_passkey_secret',
  'HMAC key shared with the Vercel server env var PASSKEY_SECRET'
)
where not exists (select 1 from vault.secrets where name = 'wasl_passkey_secret');

-- 3. Is there a valid passkey token for this user on the current request?
--    Token = "<user id>.<expires epoch>.<nonce>.<hex hmac-sha256 of the first three parts>"
create function private.passkey_token_ok(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tok text;
  v_parts text[];
  v_secret text;
  v_exp bigint;
  v_now bigint := extract(epoch from now())::bigint;
begin
  v_tok := current_setting('request.headers', true)::json ->> 'x-wasl-passkey';
  if v_tok is null then
    return false;
  end if;
  v_parts := string_to_array(v_tok, '.');
  if coalesce(array_length(v_parts, 1), 0) <> 4 or v_parts[1] <> p_user::text then
    return false;
  end if;
  v_exp := v_parts[2]::bigint;
  if v_exp < v_now or v_exp > v_now + 120 then
    return false;
  end if;
  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'wasl_passkey_secret';
  if v_secret is null then
    return false;
  end if;
  return encode(
    extensions.hmac(v_parts[1] || '.' || v_parts[2] || '.' || v_parts[3], v_secret, 'sha256'),
    'hex'
  ) = v_parts[4];
exception when others then
  return false;
end;
$$;
revoke all on function private.passkey_token_ok(uuid) from public;

-- 4. The PIN check now also accepts a passkey approval: the server sends the
--    word 'passkey' as the PIN together with the signed token header.
create or replace function private.check_pin(p_user uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row private.user_pins;
  v_max constant int := 5;
begin
  if p_pin = 'passkey' then
    if private.passkey_token_ok(p_user) then
      return jsonb_build_object('ok', true, 'via', 'passkey');
    end if;
    return jsonb_build_object('ok', false, 'error', 'passkey_failed');
  end if;
  select * into v_row from private.user_pins where user_id = p_user for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_pin');
  end if;
  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'locked', 'locked_until', v_row.locked_until);
  end if;
  if p_pin is not null and p_pin ~ '^[0-9]{4,6}$'
     and extensions.crypt(p_pin, v_row.pin_hash) = v_row.pin_hash then
    update private.user_pins
      set failed_attempts = 0, locked_until = null
      where user_id = p_user;
    return jsonb_build_object('ok', true);
  end if;
  if v_row.failed_attempts + 1 >= v_max then
    update private.user_pins
      set failed_attempts = 0, locked_until = now() + interval '15 minutes'
      where user_id = p_user;
    return jsonb_build_object('ok', false, 'error', 'locked',
      'locked_until', now() + interval '15 minutes');
  end if;
  update private.user_pins
    set failed_attempts = v_row.failed_attempts + 1
    where user_id = p_user;
  return jsonb_build_object('ok', false, 'error', 'wrong_pin',
    'remaining', v_max - (v_row.failed_attempts + 1));
end;
$$;

-- 5. Add a passkey: only with the real PIN, never for guest accounts.
create function public.passkey_add(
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

create function public.passkey_remove(p_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  delete from public.passkeys where id = p_id and user_id = auth.uid();
  return jsonb_build_object('ok', found);
end;
$$;

create function public.passkey_touch(p_id text, p_counter bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.passkeys
    set last_used_at = now(), counter = greatest(counter, coalesce(p_counter, 0))
    where id = p_id and user_id = auth.uid();
$$;

revoke all on function public.passkey_add(text, text, text[], text, text) from public, anon;
revoke all on function public.passkey_remove(text) from public, anon;
revoke all on function public.passkey_touch(text, bigint) from public, anon;
grant execute on function public.passkey_add(text, text, text[], text, text) to authenticated;
grant execute on function public.passkey_remove(text) to authenticated;
grant execute on function public.passkey_touch(text, bigint) to authenticated;
