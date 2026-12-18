-- Terebra ERP 0010: "void" status for payments and supplier invoices.
-- On its own: a new enum value can only be used after the transaction that adds it commits (0011 uses it).
alter type public.match_status add value if not exists 'void';
alter type public.si_status add value if not exists 'void';
