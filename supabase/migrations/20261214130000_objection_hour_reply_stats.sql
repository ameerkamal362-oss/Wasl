-- Objections close 1 hour after confirmation (was 24h), the other side can
-- answer an objection once with their PIN, and anyone you deal with can see
-- how many receipts you confirmed and how many of those you objected to.

-- 1) One hour to object. The confirmed receipt stays confirmed and counted.
create or replace function public.object_transaction(p_id uuid, p_reason text, p_pin text)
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
  if v_tx.status <> 'confirmed' or v_tx.confirmed_at < now() - interval '1 hour' then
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

-- 2) The other side answers an objection, once, signed with their PIN.
create table public.objection_replies (
  id bigint generated always as identity primary key,
  objection_id bigint not null unique references public.objections (id),
  user_id uuid not null references public.profiles (id),
  reply text not null check (char_length(btrim(reply)) between 2 and 200),
  created_at timestamptz not null default now()
);

create trigger objection_replies_append_only
  before update or delete on public.objection_replies
  for each row execute function private.append_only();

alter table public.objection_replies enable row level security;
revoke insert, update, delete, truncate on public.objection_replies from anon, authenticated;
revoke all on public.objection_replies from anon;

create policy "See replies on own transactions"
  on public.objection_replies for select to authenticated
  using (exists (
    select 1 from public.objections o
    join public.transactions t on t.id = o.transaction_id
    where o.id = objection_replies.objection_id
      and (select auth.uid()) in (t.payer_id, t.receiver_id)));

alter table public.transaction_events drop constraint transaction_events_event_check;
alter table public.transaction_events add constraint transaction_events_event_check
  check (event in ('created', 'scanned', 'payer_confirmed', 'receiver_confirmed', 'rejected',
                   'disputed', 'cancelled', 'dispute_resolved', 'objection', 'objection_reply'));

create function public.reply_objection(p_objection bigint, p_reply text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_obj public.objections;
  v_tx public.transactions;
  v_check jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  select * into v_obj from public.objections where id = p_objection;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into v_tx from public.transactions where id = v_obj.transaction_id;
  if v_uid not in (v_tx.payer_id, v_tx.receiver_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_obj.user_id = v_uid then
    return jsonb_build_object('ok', false, 'error', 'own_objection');
  end if;
  if exists (select 1 from public.objection_replies where objection_id = p_objection) then
    return jsonb_build_object('ok', false, 'error', 'already_replied');
  end if;
  if p_reply is null or char_length(btrim(p_reply)) not between 2 and 200 then
    return jsonb_build_object('ok', false, 'error', 'reason_invalid');
  end if;

  v_check := private.check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;

  insert into public.objection_replies (objection_id, user_id, reply)
  values (p_objection, v_uid, btrim(p_reply));
  perform private.log_event(v_tx.id, v_uid, 'objection_reply', btrim(p_reply));
  return jsonb_build_object('ok', true);
end;
$$;

-- 3) Track record: receipts confirmed, and objections made after confirming.
-- Visible to yourself, to people you have dealt with, and to someone
-- who opened your QR code.
create function public.trust_stats(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null then null
    when p_user = auth.uid()
      or exists (
        select 1 from public.transactions t
        where (t.payer_id = auth.uid() and t.receiver_id = p_user)
           or (t.receiver_id = auth.uid() and t.payer_id = p_user))
      or exists (
        select 1 from public.claim_requests c
        where c.creator_id = p_user and c.viewed_by = auth.uid())
    then jsonb_build_object(
      'confirmed', (select count(*) from public.transactions t
                    where t.status = 'confirmed' and p_user in (t.payer_id, t.receiver_id)),
      'objections', (select count(*) from public.objections o where o.user_id = p_user))
    else null
  end;
$$;

revoke execute on function public.reply_objection(bigint, text, text), public.trust_stats(uuid)
  from public, anon;
grant execute on function public.reply_objection(bigint, text, text), public.trust_stats(uuid)
  to authenticated;
