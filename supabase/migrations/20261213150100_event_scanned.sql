-- Allow the "scanned" event (someone scanned a transaction QR).
alter table public.transaction_events drop constraint transaction_events_event_check;
alter table public.transaction_events add constraint transaction_events_event_check
  check (event in ('created', 'scanned', 'payer_confirmed', 'receiver_confirmed', 'rejected',
                   'disputed', 'cancelled', 'dispute_resolved', 'objection'));
