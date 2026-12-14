-- A transaction QR now lives 3 minutes (was 10). The creator can renew it in one tap.
alter table public.claim_requests
  alter column expires_at set default now() + interval '3 minutes';
