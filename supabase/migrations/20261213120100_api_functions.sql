-- Wasl API. Every function checks auth.uid() itself and returns jsonb
-- {ok: true, ...} or {ok: false, error: '<code>', ...}. Errors are returned,
-- not raised, so a failed PIN attempt is still recorded (no rollback).

-- ---------------------------------------------------------------- PIN core
create function private.check_pin(p_user uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row private.user_pins;
  v_max constant int := 5;
begin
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

create function private.is_weak_pin(p_pin text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_pin ~ '^(\d)\1+$'
      or position(p_pin in '0123456789') > 0
      or position(p_pin in '9876543210') > 0;
$$;

create function public.has_pin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.user_pins where user_id = auth.uid());
$$;

create function public.pin_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.user_id is null then jsonb_build_object('has_pin', false)
    else jsonb_build_object(
      'has_pin', true,
      'locked_until', case when p.locked_until > now() then p.locked_until end,
      'remaining', 5 - p.failed_attempts)
  end
  from (select auth.uid() as uid) u
  left join private.user_pins p on p.user_id = u.uid;
$$;

create function public.set_pin(p_new_pin text, p_current_pin text default null)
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
  if p_new_pin is null or p_new_pin !~ '^[0-9]{4,6}$' then
    return jsonb_build_object('ok', false, 'error', 'pin_format');
  end if;
  if private.is_weak_pin(p_new_pin) then
    return jsonb_build_object('ok', false, 'error', 'pin_weak');
  end if;
  if exists (select 1 from private.user_pins where user_id = v_uid) then
    v_check := private.check_pin(v_uid, p_current_pin);
    if not (v_check ->> 'ok')::boolean then
      return v_check;
    end if;
  end if;
  insert into private.user_pins (user_id, pin_hash)
  values (v_uid, extensions.crypt(p_new_pin, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash, failed_attempts = 0,
        locked_until = null, updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------- people
create function public.find_profile_by_email(p_email text)
returns table (id uuid, full_name text, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email
  from public.profiles p
  where auth.uid() is not null
    and p.email = lower(btrim(p_email))
    and p.id <> auth.uid()
  limit 1;
$$;

-- ---------------------------------------------------------------- helpers
create function private.log_event(p_tx uuid, p_actor uuid, p_event text, p_note text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.transaction_events (transaction_id, actor_id, event, note)
  values (p_tx, p_actor, p_event, p_note);
$$;

create function private.loan_open_fils(p_loan uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  -- Amount still free to repay: loan minus confirmed, pending and disputed repayments.
  select l.amount_fils - coalesce((
    select sum(r.amount_fils) from public.transactions r
    where r.parent_id = l.id and r.status in ('confirmed', 'pending', 'disputed')), 0)
  from public.transactions l where l.id = p_loan;
$$;

-- ---------------------------------------------------------------- create
create function public.create_transaction(
  p_kind public.tx_kind,
  p_counterparty uuid,
  p_i_am_payer boolean,
  p_amount_fils bigint,
  p_reason text,
  p_due_date date default null,
  p_parent_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_loan public.transactions;
  v_payer uuid;
  v_receiver uuid;
  v_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  if not exists (select 1 from private.user_pins where user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'no_pin');
  end if;
  if p_amount_fils is null or p_amount_fils <= 0 or p_amount_fils > 100000000 then
    return jsonb_build_object('ok', false, 'error', 'amount_invalid');
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 2 and 120 then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;
  if (select count(*) from public.transactions
      where created_by = v_uid and created_at > now() - interval '24 hours') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'daily_limit');
  end if;

  if p_kind = 'repayment' then
    select * into v_loan from public.transactions
      where id = p_parent_id and kind = 'loan' for update;
    if not found or v_uid not in (v_loan.payer_id, v_loan.receiver_id) then
      return jsonb_build_object('ok', false, 'error', 'loan_not_found');
    end if;
    if v_loan.status <> 'confirmed' then
      return jsonb_build_object('ok', false, 'error', 'loan_not_confirmed');
    end if;
    if p_amount_fils > private.loan_open_fils(v_loan.id) then
      return jsonb_build_object('ok', false, 'error', 'amount_exceeds_remaining',
        'open_fils', private.loan_open_fils(v_loan.id));
    end if;
    -- Borrower pays the lender back.
    v_payer := v_loan.receiver_id;
    v_receiver := v_loan.payer_id;
  else
    if p_parent_id is not null then
      return jsonb_build_object('ok', false, 'error', 'parent_not_allowed');
    end if;
    if p_counterparty is null or p_counterparty = v_uid
       or not exists (select 1 from public.profiles where id = p_counterparty) then
      return jsonb_build_object('ok', false, 'error', 'counterparty_invalid');
    end if;
    if p_i_am_payer then
      v_payer := v_uid; v_receiver := p_counterparty;
    else
      v_payer := p_counterparty; v_receiver := v_uid;
    end if;
  end if;

  begin
    insert into public.transactions
      (kind, parent_id, payer_id, receiver_id, created_by, amount_fils, reason, due_date)
    values
      (p_kind, case when p_kind = 'repayment' then p_parent_id end, v_payer, v_receiver,
       v_uid, p_amount_fils, btrim(p_reason), case when p_kind = 'loan' then p_due_date end)
    returning id into v_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'pending_exists');
  end;

  perform private.log_event(v_id, v_uid, 'created');
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- ---------------------------------------------------------------- confirm
-- Payer taps "سلّمت" first; the receiver taps "استلمت" last, with the cash in hand.
create function public.confirm_transaction(p_id uuid, p_amount_fils bigint, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.transactions;
  v_check jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  select * into v_tx from public.transactions where id = p_id for update;
  if not found or v_uid not in (v_tx.payer_id, v_tx.receiver_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  -- Bound to exactly what the user saw.
  if p_amount_fils is distinct from v_tx.amount_fils then
    return jsonb_build_object('ok', false, 'error', 'changed');
  end if;

  if v_uid = v_tx.payer_id then
    if v_tx.status <> 'pending' or v_tx.payer_confirmed_at is not null then
      return jsonb_build_object('ok', false, 'error', 'invalid_state', 'status', v_tx.status);
    end if;
  else
    if v_tx.status = 'pending' and v_tx.payer_confirmed_at is null then
      return jsonb_build_object('ok', false, 'error', 'waiting_payer');
    end if;
    if v_tx.status not in ('pending', 'disputed') then
      return jsonb_build_object('ok', false, 'error', 'invalid_state', 'status', v_tx.status);
    end if;
    if v_tx.kind = 'repayment' and v_tx.amount_fils > (
         select l.amount_fils - coalesce(sum(r.amount_fils) filter (where r.status = 'confirmed'), 0)
         from public.transactions l
         left join public.transactions r on r.parent_id = l.id
         where l.id = v_tx.parent_id group by l.amount_fils) then
      return jsonb_build_object('ok', false, 'error', 'amount_exceeds_remaining');
    end if;
  end if;

  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;

  if v_uid = v_tx.payer_id then
    update public.transactions set payer_confirmed_at = now() where id = p_id;
    perform private.log_event(p_id, v_uid, 'payer_confirmed');
    return jsonb_build_object('ok', true, 'status', 'pending', 'step', 'payer_confirmed');
  end if;

  update public.transactions
    set receiver_confirmed_at = now(), status = 'confirmed', confirmed_at = now()
    where id = p_id;
  perform private.log_event(p_id, v_uid,
    case when v_tx.status = 'disputed' then 'dispute_resolved' else 'receiver_confirmed' end);
  return jsonb_build_object('ok', true, 'status', 'confirmed');
end;
$$;

-- ---------------------------------------------------------------- reject (receiver)
create function public.reject_transaction(p_id uuid, p_reason text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.transactions;
  v_check jsonb;
  v_status public.tx_status;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  select * into v_tx from public.transactions where id = p_id for update;
  if not found or v_uid not in (v_tx.payer_id, v_tx.receiver_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_uid <> v_tx.receiver_id or v_tx.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'invalid_state', 'status', v_tx.status);
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 2 and 200 then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;

  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;

  -- If the payer already said "سلّمت", a rejection becomes a dispute, not a silent no.
  v_status := case when v_tx.payer_confirmed_at is not null then 'disputed' else 'rejected' end;
  update public.transactions
    set status = v_status, rejected_at = now(), reject_reason = btrim(p_reason)
    where id = p_id;
  perform private.log_event(p_id, v_uid,
    case when v_status = 'disputed' then 'disputed' else 'rejected' end, btrim(p_reason));
  return jsonb_build_object('ok', true, 'status', v_status);
end;
$$;

-- ---------------------------------------------------------------- cancel
-- Pending: the creator withdraws the request. Disputed: the payer says "استرجعت الفلوس".
create function public.cancel_transaction(p_id uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.transactions;
  v_check jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  select * into v_tx from public.transactions where id = p_id for update;
  if not found or v_uid not in (v_tx.payer_id, v_tx.receiver_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if not ((v_tx.status = 'pending' and v_uid = v_tx.created_by)
       or (v_tx.status = 'disputed' and v_uid = v_tx.payer_id)) then
    return jsonb_build_object('ok', false, 'error', 'invalid_state', 'status', v_tx.status);
  end if;

  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;

  update public.transactions set status = 'cancelled', cancelled_at = now() where id = p_id;
  perform private.log_event(p_id, v_uid, 'cancelled');
  return jsonb_build_object('ok', true, 'status', 'cancelled');
end;
$$;

-- ---------------------------------------------------------------- objection (24h)
-- Adds a visible note. The confirmed receipt stays confirmed and counted.
create function public.object_transaction(p_id uuid, p_reason text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.transactions;
  v_check jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  select * into v_tx from public.transactions where id = p_id;
  if not found or v_uid not in (v_tx.payer_id, v_tx.receiver_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_tx.status <> 'confirmed' or v_tx.confirmed_at < now() - interval '24 hours' then
    return jsonb_build_object('ok', false, 'error', 'objection_closed');
  end if;
  if exists (select 1 from public.objections where transaction_id = p_id and user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'already_objected');
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 2 and 200 then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;

  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;

  insert into public.objections (transaction_id, user_id, reason) values (p_id, v_uid, btrim(p_reason));
  perform private.log_event(p_id, v_uid, 'objection', btrim(p_reason));
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------- public verify
-- Minimal facts for anyone holding the receipt's secret verify code.
create function public.verify_receipt(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'found', true,
    'receipt_seq', t.receipt_seq,
    'kind', t.kind,
    'status', t.status,
    'amount_fils', t.amount_fils,
    'created_at', t.created_at,
    'confirmed_at', t.confirmed_at,
    'payer_name', split_part(pp.full_name, ' ', 1),
    'receiver_name', split_part(pr.full_name, ' ', 1),
    'has_objection', exists (select 1 from public.objections o where o.transaction_id = t.id))
  from public.transactions t
  join public.profiles pp on pp.id = t.payer_id
  join public.profiles pr on pr.id = t.receiver_id
  where t.verify_code = p_code;
$$;

-- ---------------------------------------------------------------- grants
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.has_pin(), public.pin_status(), public.set_pin(text, text),
  public.find_profile_by_email(text),
  public.create_transaction(public.tx_kind, uuid, boolean, bigint, text, date, uuid),
  public.confirm_transaction(uuid, bigint, text),
  public.reject_transaction(uuid, text, text),
  public.cancel_transaction(uuid, text),
  public.object_transaction(uuid, text, text),
  public.verify_receipt(text)
  from public, anon;
grant execute on function
  public.has_pin(), public.pin_status(), public.set_pin(text, text),
  public.find_profile_by_email(text),
  public.create_transaction(public.tx_kind, uuid, boolean, bigint, text, date, uuid),
  public.confirm_transaction(uuid, bigint, text),
  public.reject_transaction(uuid, text, text),
  public.cancel_transaction(uuid, text),
  public.object_transaction(uuid, text, text)
  to authenticated;
grant execute on function public.verify_receipt(text) to anon, authenticated;
