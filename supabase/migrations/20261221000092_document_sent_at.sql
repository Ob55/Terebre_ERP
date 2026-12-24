-- Add sent_at to receipts and delivery_notes for tracking when documents were emailed to customers.
alter table public.receipts add column if not exists sent_at timestamptz;
alter table public.delivery_notes add column if not exists sent_at timestamptz;
