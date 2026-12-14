-- Guest accounts: confirm a scanned QR with just a name and a PIN (Supabase anonymous sign-in).
-- A guest is tied to their own phone's session, has a PIN like everyone else,
-- is shown as "ضيف" to the other side, and cannot start transactions.
-- Adding an email later turns the guest into a normal account (same history).

alter table public.profiles alter column email drop not null;
alter table public.profiles add column is_guest boolean not null default false;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_guest boolean := coalesce(new.is_anonymous, false);
  v_email text := nullif(lower(btrim(coalesce(new.email, ''))), '');
begin
  if char_length(v_name) < 2 and v_email is not null then
    v_name := split_part(v_email, '@', 1);
  end if;
  if char_length(v_name) < 2 then
    v_name := 'ضيف';
  end if;
  insert into public.profiles (id, full_name, email, is_guest)
  values (new.id, left(v_name, 60), v_email, v_guest);
  return new;
end;
$$;

-- When a guest adds and confirms an email, the profile follows.
create function private.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email or new.is_anonymous is distinct from old.is_anonymous then
    update public.profiles
      set email = coalesce(nullif(lower(btrim(coalesce(new.email, ''))), ''), email),
          is_guest = coalesce(new.is_anonymous, false)
      where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_updated
  after update on auth.users
  for each row execute function private.handle_user_updated();

-- Guests can confirm or reject, but never start a transaction or a QR.
create function private.block_guest_tx()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles where id = new.created_by and is_guest) then
    raise exception 'guest_cannot_create';
  end if;
  return new;
end;
$$;

create function private.block_guest_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles where id = new.creator_id and is_guest) then
    raise exception 'guest_cannot_create';
  end if;
  return new;
end;
$$;

create trigger transactions_block_guest
  before insert on public.transactions
  for each row execute function private.block_guest_tx();

create trigger claim_requests_block_guest
  before insert on public.claim_requests
  for each row execute function private.block_guest_claim();
