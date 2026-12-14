-- Each side always sees what the other one did.
-- 1) A scanned QR can be declined ("not me", "wrong amount", ...) and the creator sees who and why.
-- 2) The creator sees who opened the code while they review it.
-- 3) Before any cash moves, either side can cancel with a reason, and the other side sees it.
-- 4) Events stream live so a toast can show the other side's action anywhere in the app.

alter table public.claim_requests drop constraint claim_requests_status_check;
alter table public.claim_requests add constraint claim_requests_status_check
  check (status in ('open', 'claimed', 'cancelled', 'declined'));
alter table public.claim_requests
  add column viewed_by uuid references public.profiles (id),
  add column viewed_at timestamptz,
  add column declined_by uuid references public.profiles (id),
  add column declined_at timestamptz,
  add column decline_reason text
    check (decline_reason in ('not_me', 'wrong_amount', 'wrong_reason', 'changed_mind'));

-- The viewer can see the claim they opened (for their own "declined" screen).
drop policy "Creator and claimer see the claim" on public.claim_requests;
create policy "Creator, claimer and viewer see the claim"
  on public.claim_requests for select to authenticated
  using ((select auth.uid()) in (creator_id, claimed_by, viewed_by, declined_by));

alter table public.transactions
  add column cancelled_by uuid references public.profiles (id),
  add column cancel_reason text check (char_length(cancel_reason) <= 200);

-- claim_details now records who is looking (latest viewer wins) and knows "declined".
drop function public.claim_details(text);
create function public.claim_details(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.claim_requests;
  v_p public.profiles;
begin
  if v_uid is null or p_token !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('found', false);
  end if;
  select * into v_c from public.claim_requests where token = p_token;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  select * into v_p from public.profiles where id = v_c.creator_id;

  if v_c.status = 'open' and v_c.expires_at > now() and v_uid <> v_c.creator_id
     and v_c.viewed_by is distinct from v_uid then
    update public.claim_requests set viewed_by = v_uid, viewed_at = now() where id = v_c.id;
  end if;

  return jsonb_build_object(
    'found', true,
    'id', v_c.id,
    'kind', v_c.kind,
    'creator_pays', v_c.creator_pays,
    'amount_fils', v_c.amount_fils,
    'reason', v_c.reason,
    'due_date', v_c.due_date,
    'status', case when v_c.status = 'open' and v_c.expires_at <= now() then 'expired' else v_c.status end,
    'is_creator', v_c.creator_id = v_uid,
    'claimed_by_me', v_c.claimed_by = v_uid,
    'declined_by_me', v_c.declined_by = v_uid,
    'transaction_id', case when v_uid in (v_c.creator_id, v_c.claimed_by) then v_c.transaction_id end,
    'creator', jsonb_build_object(
      'id', v_p.id, 'full_name', v_p.full_name, 'email', v_p.email, 'member_since', v_p.created_at),
    'dealt_before', exists (
      select 1 from public.transactions t
      where t.status = 'confirmed'
        and ((t.payer_id = v_uid and t.receiver_id = v_p.id)
          or (t.payer_id = v_p.id and t.receiver_id = v_uid))));
end;
$$;
revoke execute on function public.claim_details(text) from public, anon;
grant execute on function public.claim_details(text) to authenticated;

create function public.decline_claim(p_token text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.claim_requests;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  if p_reason is null or p_reason not in ('not_me', 'wrong_amount', 'wrong_reason', 'changed_mind') then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;
  select * into v_c from public.claim_requests
    where token = p_token and p_token ~ '^[0-9a-f]{32}$' for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'claim_not_found');
  end if;
  if v_c.creator_id = v_uid then
    return jsonb_build_object('ok', false, 'error', 'own_claim');
  end if;
  if v_c.status = 'declined' and v_c.declined_by = v_uid then
    return jsonb_build_object('ok', true);
  end if;
  if v_c.status = 'claimed' then
    return jsonb_build_object('ok', false, 'error', 'claim_taken');
  end if;
  if v_c.status in ('cancelled', 'declined') then
    return jsonb_build_object('ok', false, 'error', 'claim_cancelled');
  end if;
  if v_c.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'claim_expired');
  end if;
  update public.claim_requests
    set status = 'declined', declined_by = v_uid, declined_at = now(), decline_reason = p_reason,
        viewed_by = v_uid, viewed_at = coalesce(viewed_at, now())
    where id = v_c.id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.decline_claim(text, text) from public, anon;
grant execute on function public.decline_claim(text, text) to authenticated;

-- Cancel: before "سلّمت" either side may back out (with a reason); after it, only the payer.
drop function public.cancel_transaction(uuid, text);
create function public.cancel_transaction(p_id uuid, p_pin text, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.transactions;
  v_check jsonb;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  select * into v_tx from public.transactions where id = p_id for update;
  if not found or v_uid not in (v_tx.payer_id, v_tx.receiver_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if not (
       (v_tx.status = 'pending' and v_tx.payer_confirmed_at is null)
    or (v_tx.status = 'pending' and v_tx.payer_confirmed_at is not null and v_uid = v_tx.payer_id)
    or (v_tx.status = 'disputed' and v_uid = v_tx.payer_id)) then
    return jsonb_build_object('ok', false, 'error', 'invalid_state', 'status', v_tx.status);
  end if;
  if v_reason is not null and char_length(v_reason) > 200 then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;
  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;
  update public.transactions
    set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid, cancel_reason = v_reason
    where id = p_id;
  perform private.log_event(p_id, v_uid, 'cancelled', v_reason);
  return jsonb_build_object('ok', true, 'status', 'cancelled');
end;
$$;
revoke execute on function public.cancel_transaction(uuid, text, text) from public, anon;
grant execute on function public.cancel_transaction(uuid, text, text) to authenticated;

alter publication supabase_realtime add table public.transaction_events;
