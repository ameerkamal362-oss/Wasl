-- Transaction QR: the creator types the amount and shows a QR; whoever scans
-- it (and logs in) becomes the other party. Single use, expires in 10 minutes.

create table public.claim_requests (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  creator_id uuid not null references public.profiles (id),
  kind public.tx_kind not null check (kind in ('cash', 'loan')),
  creator_pays boolean not null,
  amount_fils bigint not null check (amount_fils between 1 and 100000000),
  reason text not null check (char_length(reason) between 2 and 120),
  due_date date,
  status text not null default 'open' check (status in ('open', 'claimed', 'cancelled')),
  expires_at timestamptz not null default now() + interval '10 minutes',
  claimed_by uuid references public.profiles (id),
  claimed_at timestamptz,
  transaction_id uuid references public.transactions (id),
  created_at timestamptz not null default now()
);

create index claim_requests_creator_idx on public.claim_requests (creator_id, created_at desc);

alter table public.claim_requests enable row level security;
revoke all on public.claim_requests from anon;
revoke insert, update, delete, truncate on public.claim_requests from authenticated;

create policy "Creator and claimer see the claim"
  on public.claim_requests for select to authenticated
  using ((select auth.uid()) in (creator_id, claimed_by));

alter publication supabase_realtime add table public.claim_requests;

-- ---------------------------------------------------------------- create
create function public.create_claim(
  p_kind public.tx_kind,
  p_creator_pays boolean,
  p_amount_fils bigint,
  p_reason text,
  p_due_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  if not exists (select 1 from private.user_pins where user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'no_pin');
  end if;
  if p_kind not in ('cash', 'loan') then
    return jsonb_build_object('ok', false, 'error', 'invalid_state');
  end if;
  if p_amount_fils is null or p_amount_fils <= 0 or p_amount_fils > 100000000 then
    return jsonb_build_object('ok', false, 'error', 'amount_invalid');
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 2 and 120 then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;
  if (select count(*) from public.claim_requests
      where creator_id = v_uid and created_at > now() - interval '24 hours') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'daily_limit');
  end if;
  -- One live QR per person: older open ones stop working.
  update public.claim_requests set status = 'cancelled'
    where creator_id = v_uid and status = 'open';
  insert into public.claim_requests (creator_id, kind, creator_pays, amount_fils, reason, due_date)
  values (v_uid, p_kind, p_creator_pays, p_amount_fils, btrim(p_reason),
          case when p_kind = 'loan' then p_due_date end)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- ---------------------------------------------------------------- preview (before login)
-- Only who is asking, never the amount or reason.
create function public.claim_preview(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'found', true,
      'creator_first_name', split_part(p.full_name, ' ', 1),
      'creator_pays', c.creator_pays,
      'kind', c.kind,
      'usable', c.status = 'open' and c.expires_at > now())
    from public.claim_requests c
    join public.profiles p on p.id = c.creator_id
    where p_token ~ '^[0-9a-f]{32}$' and c.token = p_token), jsonb_build_object('found', false));
$$;

-- ---------------------------------------------------------------- details (logged in)
create function public.claim_details(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'found', true,
      'id', c.id,
      'kind', c.kind,
      'creator_pays', c.creator_pays,
      'amount_fils', c.amount_fils,
      'reason', c.reason,
      'due_date', c.due_date,
      'status', case
        when c.status = 'open' and c.expires_at <= now() then 'expired'
        else c.status end,
      'is_creator', c.creator_id = auth.uid(),
      'claimed_by_me', c.claimed_by = auth.uid(),
      'transaction_id', case when auth.uid() in (c.creator_id, c.claimed_by) then c.transaction_id end,
      'creator', jsonb_build_object(
        'id', p.id, 'full_name', p.full_name, 'email', p.email, 'member_since', p.created_at),
      'dealt_before', exists (
        select 1 from public.transactions t
        where t.status = 'confirmed'
          and ((t.payer_id = auth.uid() and t.receiver_id = p.id)
            or (t.payer_id = p.id and t.receiver_id = auth.uid()))))
    from public.claim_requests c
    join public.profiles p on p.id = c.creator_id
    where auth.uid() is not null
      and p_token ~ '^[0-9a-f]{32}$' and c.token = p_token), jsonb_build_object('found', false));
$$;

-- ---------------------------------------------------------------- claim
create function public.claim_request(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.claim_requests;
  v_payer uuid;
  v_receiver uuid;
  v_tx uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('ok', false, 'error', 'claim_not_found');
  end if;
  select * into v_c from public.claim_requests where token = p_token for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'claim_not_found');
  end if;
  if v_c.creator_id = v_uid then
    return jsonb_build_object('ok', false, 'error', 'own_claim');
  end if;
  if v_c.status = 'claimed' then
    if v_c.claimed_by = v_uid then
      return jsonb_build_object('ok', true, 'transaction_id', v_c.transaction_id);
    end if;
    return jsonb_build_object('ok', false, 'error', 'claim_taken');
  end if;
  if v_c.status = 'cancelled' then
    return jsonb_build_object('ok', false, 'error', 'claim_cancelled');
  end if;
  if v_c.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'claim_expired');
  end if;

  if v_c.creator_pays then
    v_payer := v_c.creator_id; v_receiver := v_uid;
  else
    v_payer := v_uid; v_receiver := v_c.creator_id;
  end if;

  begin
    insert into public.transactions
      (kind, payer_id, receiver_id, created_by, amount_fils, reason, due_date)
    values (v_c.kind, v_payer, v_receiver, v_c.creator_id, v_c.amount_fils, v_c.reason, v_c.due_date)
    returning id into v_tx;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'pending_exists');
  end;

  perform private.log_event(v_tx, v_c.creator_id, 'created');
  perform private.log_event(v_tx, v_uid, 'scanned');
  update public.claim_requests
    set status = 'claimed', claimed_by = v_uid, claimed_at = now(), transaction_id = v_tx
    where id = v_c.id;
  return jsonb_build_object('ok', true, 'transaction_id', v_tx);
end;
$$;

-- ---------------------------------------------------------------- cancel
create function public.cancel_claim(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.claim_requests set status = 'cancelled'
    where id = p_id and creator_id = auth.uid() and status = 'open';
  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_state');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function
  public.create_claim(public.tx_kind, boolean, bigint, text, date),
  public.claim_preview(text), public.claim_details(text),
  public.claim_request(text), public.cancel_claim(uuid)
  from public, anon;
grant execute on function
  public.create_claim(public.tx_kind, boolean, bigint, text, date),
  public.claim_details(text), public.claim_request(text), public.cancel_claim(uuid)
  to authenticated;
grant execute on function public.claim_preview(text) to anon, authenticated;
