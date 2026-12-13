-- Personal QR code: a random, unguessable code per user (not the user id),
-- so people can pick each other by scanning instead of typing an email.
alter table public.profiles
  add column public_code text not null unique
  default encode(extensions.gen_random_bytes(6), 'hex');

create function public.lookup_by_code(p_code text)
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
      and p_code ~ '^[0-9a-f]{12}$'
      and p.public_code = p_code
      and p.id <> auth.uid()
    limit 1), jsonb_build_object('found', false));
$$;

revoke execute on function public.lookup_by_code(text) from public, anon;
grant execute on function public.lookup_by_code(text) to authenticated;
