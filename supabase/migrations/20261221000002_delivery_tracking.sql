-- Delivery tracking enhancements (PRD 6.18.7)

-- Expand delivery_notes status to include pending and failed
alter table public.delivery_notes drop constraint if exists delivery_notes_status_check;
alter table public.delivery_notes add constraint delivery_notes_status_check
  check (status in ('pending', 'dispatched', 'out_for_delivery', 'delivered', 'partial', 'failed'));

-- Add tracking columns
alter table public.delivery_notes add column if not exists dispatched_at timestamptz;
alter table public.delivery_notes add column if not exists out_for_delivery_at timestamptz;
alter table public.delivery_notes add column if not exists failed_reason text;
alter table public.delivery_notes add column if not exists delivery_status_note text;

-- Add fix_type to complaints for recording resolution type
alter table public.complaints add column if not exists fix_type text
  check (fix_type in ('replacement', 'credit', 'refund', 'other'));
alter table public.complaints add column if not exists callback_notes text;

-- Index for delivery status queries
create index if not exists idx_dn_status on public.delivery_notes(status);
create index if not exists idx_dn_rider on public.delivery_notes(rider_id);
create index if not exists idx_dn_dispatched_at on public.delivery_notes(dispatched_at);
