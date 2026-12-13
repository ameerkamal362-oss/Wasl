-- Wasl core schema: profiles, private PINs, transactions (cash, loan, repayment),
-- an append-only event log and objections. Clients never write tables directly:
-- every write goes through SECURITY DEFINER functions that check the caller.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- types
create type public.tx_kind as enum ('cash', 'loan', 'repayment');
create type public.tx_status as enum ('pending', 'confirmed', 'rejected', 'disputed', 'cancelled');

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 60),
  email text not null unique check (email = lower(email)),
  created_at timestamptz not null default now()
);

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
begin
  if char_length(v_name) < 2 then
    v_name := split_part(new.email, '@', 1);
  end if;
  insert into public.profiles (id, full_name, email)
  values (new.id, left(rpad(v_name, 2, '_'), 60), lower(new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------- PINs (private, bcrypt)
create table private.user_pins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pin_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- transactions
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  receipt_seq bigint generated always as identity unique,
  kind public.tx_kind not null,
  parent_id uuid references public.transactions (id),
  payer_id uuid not null references public.profiles (id),
  receiver_id uuid not null references public.profiles (id),
  created_by uuid not null references public.profiles (id),
  amount_fils bigint not null check (amount_fils > 0 and amount_fils <= 100000000),
  reason text not null check (char_length(btrim(reason)) between 2 and 120),
  due_date date,
  status public.tx_status not null default 'pending',
  payer_confirmed_at timestamptz,
  receiver_confirmed_at timestamptz,
  confirmed_at timestamptz,
  rejected_at timestamptz,
  reject_reason text check (reject_reason is null or char_length(btrim(reject_reason)) between 2 and 200),
  cancelled_at timestamptz,
  verify_code text not null unique default encode(extensions.gen_random_bytes(8), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tx_distinct_parties check (payer_id <> receiver_id),
  constraint tx_creator_is_party check (created_by in (payer_id, receiver_id)),
  constraint tx_parent_only_for_repayment check ((kind = 'repayment') = (parent_id is not null)),
  constraint tx_due_only_for_loan check (due_date is null or kind = 'loan')
);

create index transactions_payer_idx on public.transactions (payer_id, created_at desc);
create index transactions_receiver_idx on public.transactions (receiver_id, created_at desc);
create index transactions_parent_idx on public.transactions (parent_id);
-- Anti-fraud: only one open request at a time between the same two people.
create unique index transactions_one_pending_per_pair
  on public.transactions (least(payer_id, receiver_id), greatest(payer_id, receiver_id))
  where status = 'pending';

-- Core fields never change; finished records never change; nothing is ever deleted.
create function private.guard_transactions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Wasl records cannot be deleted';
  end if;
  if old.status in ('confirmed', 'rejected', 'cancelled') then
    raise exception 'This record is final and cannot be changed';
  end if;
  if new.kind is distinct from old.kind
     or new.parent_id is distinct from old.parent_id
     or new.payer_id is distinct from old.payer_id
     or new.receiver_id is distinct from old.receiver_id
     or new.created_by is distinct from old.created_by
     or new.amount_fils is distinct from old.amount_fils
     or new.reason is distinct from old.reason
     or new.due_date is distinct from old.due_date
     or new.verify_code is distinct from old.verify_code
     or new.created_at is distinct from old.created_at then
    raise exception 'Core transaction fields are immutable';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger transactions_guard
  before update or delete on public.transactions
  for each row execute function private.guard_transactions();

-- ---------------------------------------------------------------- events and objections
create table public.transaction_events (
  id bigint generated always as identity primary key,
  transaction_id uuid not null references public.transactions (id),
  actor_id uuid not null references public.profiles (id),
  event text not null check (event in (
    'created', 'payer_confirmed', 'receiver_confirmed', 'rejected',
    'disputed', 'cancelled', 'dispute_resolved', 'objection')),
  note text,
  created_at timestamptz not null default now()
);
create index transaction_events_tx_idx on public.transaction_events (transaction_id, created_at);

create table public.objections (
  id bigint generated always as identity primary key,
  transaction_id uuid not null references public.transactions (id),
  user_id uuid not null references public.profiles (id),
  reason text not null check (char_length(btrim(reason)) between 2 and 200),
  created_at timestamptz not null default now(),
  unique (transaction_id, user_id)
);

create function private.append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'This table is append-only';
end;
$$;

create trigger transaction_events_append_only
  before update or delete on public.transaction_events
  for each row execute function private.append_only();
create trigger objections_append_only
  before update or delete on public.objections
  for each row execute function private.append_only();

-- ---------------------------------------------------------------- loan balances
create view public.loan_balances
with (security_invoker = true)
as
select
  l.id as loan_id,
  l.amount_fils,
  coalesce(sum(r.amount_fils) filter (where r.status = 'confirmed'), 0)::bigint as repaid_fils,
  (l.amount_fils - coalesce(sum(r.amount_fils) filter (where r.status = 'confirmed'), 0))::bigint as remaining_fils
from public.transactions l
left join public.transactions r on r.parent_id = l.id and r.kind = 'repayment'
where l.kind = 'loan'
group by l.id, l.amount_fils;

-- ---------------------------------------------------------------- row level security
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_events enable row level security;
alter table public.objections enable row level security;

revoke insert, update, delete, truncate on public.profiles, public.transactions,
  public.transaction_events, public.objections from anon, authenticated;
revoke all on public.profiles, public.transactions, public.transaction_events,
  public.objections, public.loan_balances from anon;

create policy "See own transactions"
  on public.transactions for select to authenticated
  using ((select auth.uid()) in (payer_id, receiver_id));

create policy "See own profile and counterparties"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.transactions t
      where (t.payer_id = (select auth.uid()) and t.receiver_id = profiles.id)
         or (t.receiver_id = (select auth.uid()) and t.payer_id = profiles.id)
    )
  );

create policy "See events of own transactions"
  on public.transaction_events for select to authenticated
  using (exists (
    select 1 from public.transactions t
    where t.id = transaction_events.transaction_id
      and (select auth.uid()) in (t.payer_id, t.receiver_id)));

create policy "See objections on own transactions"
  on public.objections for select to authenticated
  using (exists (
    select 1 from public.transactions t
    where t.id = objections.transaction_id
      and (select auth.uid()) in (t.payer_id, t.receiver_id)));

-- Live updates (the payer sees "confirmed" on their own phone).
alter publication supabase_realtime add table public.transactions;
