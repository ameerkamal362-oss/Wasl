-- 1) Close a loophole: once the payer said "سلّمت", only the payer may cancel a
--    pending request. Otherwise a receiver who created the request could take
--    the cash and cancel instead of rejecting (which would become a dispute).
-- 2) lookup_person: find someone by email, with first-time and account-age hints.

create or replace function public.cancel_transaction(p_id uuid, p_pin text)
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
  if not (
       (v_tx.status = 'pending' and v_tx.payer_confirmed_at is null and v_uid = v_tx.created_by)
    or (v_tx.status = 'pending' and v_tx.payer_confirmed_at is not null and v_uid = v_tx.payer_id)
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

create function public.lookup_person(p_email text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'found', true,
      'id', p.id,
      'full_name', p.full_name,
      'email', p.email,
      'member_since', p.created_at,
      'dealt_before', exists (
        select 1 from public.transactions t
        where t.status = 'confirmed'
          and ((t.payer_id = auth.uid() and t.receiver_id = p.id)
            or (t.payer_id = p.id and t.receiver_id = auth.uid()))))
    from public.profiles p
    where auth.uid() is not null
      and p.email = lower(btrim(p_email))
      and p.id <> auth.uid()
    limit 1), jsonb_build_object('found', false));
$$;

revoke execute on function public.lookup_person(text) from public, anon;
grant execute on function public.lookup_person(text) to authenticated;
