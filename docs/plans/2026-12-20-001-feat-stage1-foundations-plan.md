---
title: "feat: Stage 1 Foundations — Templates, Quotations, Delivery Notes, Receipts, Linked Records"
type: feat
status: active
date: 2026-12-20
origin: docs/brainstorms/2026-12-20-prd-v1.2-implementation-requirements.md
---

# Stage 1: Foundations — Templates, Quotations, Delivery Notes, Receipts, Linked Records

## Overview

Stage 1 transforms the existing Terebra ERP from a basic order-to-cash tool into a document-complete business platform. It adds the three missing document types (quotation, delivery note, receipt), redesigns all PDF templates to match the Terebra Botanicals brand, links every record in the transaction chain, expands settings for the full company profile, and tailors the dashboard per role.

**Scope:** R1 through R9 from the origin document (see origin: `docs/brainstorms/2026-12-20-prd-v1.2-implementation-requirements.md`).

## Problem Statement / Motivation

The current ERP generates invoices and POs as PDFs but lacks quotations, delivery notes, and receipts. The existing PDFs use generic Helvetica fonts and a plain green "T" mark instead of the Terebra Botanicals branded layout from the Excel templates. There is no way to follow a transaction chain (quote to order to invoice to delivery to receipt) or search across all document types. The dashboard is one-size-fits-all rather than role-specific.

Brian Mwangi (platform owner) needs these foundations before the money-core (Stage 2) and delivery (Stage 3) modules can build on top. Every later stage depends on the document template system, the linked-records infrastructure, and the settings expansion delivered here.

## Proposed Solution

Seven implementation phases, each independently deployable:

| Phase | Deliverable | Days est. |
|-------|-------------|-----------|
| 1A | Database migration: new tables + settings columns | 1 |
| 1B | PDF template system: fonts, brand layout, shared components | 1 |
| 1C | Quotation module: table, form, list, detail, PDF, convert-to-order | 2 |
| 1D | Delivery note module: table, auto-create on delivery, PDF | 1.5 |
| 1E | Receipt module: table, auto-generate on payment match, PDF | 1.5 |
| 1F | Interlinked records: linked panel component, create-from buttons, global search | 1.5 |
| 1G | Settings expansion + home screens per role | 1 |

Total estimated effort: ~10 working days.

## Technical Approach

### Architecture

All new features follow the patterns established in the existing codebase:

- **Database**: Supabase migrations in `supabase/migrations/`, security-definer functions for business logic, RLS policies
- **PDF generation**: `@react-pdf/renderer` with shared styles in `lib/pdf/styles.ts`, data loaders in `lib/data/`, route handlers at `app/api/[entity]/[id]/pdf/route.ts`
- **Pages**: Next.js App Router under `app/(app)/`, server components with `requireRole()` auth, server actions for mutations
- **Forms**: Client components with `useActionState`, modal intercepting routes under `@modal/`
- **Navigation**: `lib/nav.ts` with role-based filtering

### Implementation Phases

#### Phase 1A: Database Migration — New Tables and Settings Columns

**File:** `supabase/migrations/20261220000001_stage1_foundations.sql`

**New tables:**

```sql
-- Quotations
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  quote_no text not null unique,
  customer_id uuid not null references public.customers(id),
  prepared_by uuid references public.profiles(id),
  quote_date date not null default public.today_eat(),
  valid_until date not null,
  status text not null default 'draft'
    check (status in ('draft','sent','accepted','expired','cancelled')),
  subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  notes text,
  accepted_at timestamptz,
  so_id uuid references public.sales_orders(id),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date
);

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  quote_id uuid not null references public.quotations(id) on delete cascade,
  line_no int not null default 1,
  product_id uuid references public.products(id),
  custom_mix_id uuid references public.custom_mixes(id),
  description text not null,
  unit text not null default 'unit',
  qty numeric(12,3) not null,
  unit_price numeric(12,2) not null,
  discount numeric(12,2) not null default 0,
  line_total numeric(12,2) generated always as (
    round(qty * unit_price, 2) - discount
  ) stored
);

-- Delivery notes
create table public.delivery_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  dn_no text not null unique,
  so_id uuid not null references public.sales_orders(id),
  invoice_id uuid references public.invoices(id),
  customer_id uuid not null references public.customers(id),
  delivery_date date not null default public.today_eat(),
  delivery_address text,
  delivered_by text,
  status text not null default 'dispatched'
    check (status in ('dispatched','delivered','partial')),
  notes text,
  received_at timestamptz,
  received_by_name text
);

create table public.dn_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  dn_id uuid not null references public.delivery_notes(id) on delete cascade,
  so_line_id uuid not null references public.so_lines(id),
  description text not null,
  unit text not null default 'unit',
  ordered numeric(12,3) not null,
  delivered numeric(12,3) not null,
  outstanding numeric(12,3) generated always as (ordered - delivered) stored
);

-- Receipts
create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  receipt_no text not null unique,
  payment_id uuid not null references public.payments(id),
  customer_id uuid not null references public.customers(id),
  receipt_date date not null default public.today_eat(),
  total_received numeric(12,2) not null,
  method text,
  transaction_ref text,
  issued_by uuid references public.profiles(id)
);

create table public.receipt_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  receipt_id uuid not null references public.receipts(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id),
  invoice_no text not null,
  invoice_total numeric(12,2) not null,
  this_payment numeric(12,2) not null,
  balance numeric(12,2) not null
);
```

**New doc_kinds:**

```sql
insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('quotation',      'QT',  true, 4),
  ('delivery_note',  'DN',  true, 4),
  ('receipt',        'RCT', true, 4);
```

**Settings expansion** (add columns to existing table):

```sql
alter table public.settings add column if not exists physical_address text;
alter table public.settings add column if not exists website text default 'www.terebra.africa';
alter table public.settings add column if not exists company_reg text;
alter table public.settings add column if not exists tax_status_line text default 'Not registered for VAT. No VAT charged.';
alter table public.settings add column if not exists bank_name text;
alter table public.settings add column if not exists bank_branch text;
alter table public.settings add column if not exists account_name text;
alter table public.settings add column if not exists account_number text;
alter table public.settings add column if not exists swift_code text;
alter table public.settings add column if not exists quote_validity_days int not null default 30;
alter table public.settings add column if not exists signature_url text;
alter table public.settings add column if not exists stamp_url text;
alter table public.settings add column if not exists brand_color text default '#94D769';
alter table public.settings add column if not exists mpesa_account_no text;
```

**Quotation auto-numbering:**

```sql
alter table public.quotations alter column quote_no
  set default public.next_doc_no('quotation');
alter table public.delivery_notes alter column dn_no
  set default public.next_doc_no('delivery_note');
alter table public.receipts alter column receipt_no
  set default public.next_doc_no('receipt');
```

**Add FK from sales_orders to quotation:**

```sql
alter table public.sales_orders add column if not exists quote_id uuid
  references public.quotations(id);
```

**RLS policies:** Follow the existing pattern. Quotations, delivery notes, and receipts are visible to staff (admin, lead, viewer) and restricted by supplier_id for supplier role. Receipts are also visible to the customer via the customer_id match (future portal use).

**Decision on invoice prefix (TB vs INV):** Keep the existing TB prefix for backward compatibility. Existing invoices already have TB-YYYY-#### numbers in the database and on printed documents. Renumbering would be disruptive. Add a note in settings that "TB" stands for "Terebra" and maps to what the PRD calls "INV". The same reasoning applies to CUS vs CUST. (see origin: requirements doc, R8)

**Success criteria:**
- [ ] Migration runs cleanly on existing Supabase instance
- [ ] All new tables have appropriate RLS policies
- [ ] `next_doc_no()` works for QT, DN, RCT
- [ ] Settings columns accept the full company profile from PRD 7.1

---

#### Phase 1B: PDF Template System — Fonts, Brand Layout, Shared Components

**Files to create/modify:**

| File | Action |
|------|--------|
| `public/fonts/century-gothic.ttf` | Add font file |
| `public/fonts/century-gothic-bold.ttf` | Add font file |
| `public/fonts/calibri.ttf` | Add font file |
| `public/fonts/calibri-bold.ttf` | Add font file |
| `lib/pdf/fonts.ts` | New: Font.register calls |
| `lib/pdf/styles.ts` | Update: use registered fonts |
| `lib/pdf/brand.tsx` | Update: full header with logo + company details |
| `lib/pdf/layout.tsx` | New: shared A4 page layout (header, party block, details box, footer, signatures) |
| `lib/pdf/signatures.tsx` | New: two signature blocks component |
| `lib/pdf/invoice.tsx` | Refactor to use new layout |
| `lib/pdf/po.tsx` | Refactor to use new layout |
| `lib/pdf/statement.tsx` | Refactor to use new layout |

**Font registration** (`lib/pdf/fonts.ts`):

```tsx
import { Font } from '@react-pdf/renderer'

Font.register({
  family: 'CenturyGothic',
  fonts: [
    { src: '/fonts/century-gothic.ttf' },
    { src: '/fonts/century-gothic-bold.ttf', fontWeight: 700 },
  ],
})

Font.register({
  family: 'Calibri',
  fonts: [
    { src: '/fonts/calibri.ttf' },
    { src: '/fonts/calibri-bold.ttf', fontWeight: 700 },
  ],
})
```

Note: @react-pdf/renderer supports TTF and WOFF only (not OTF or variable fonts). Century Gothic and Calibri TTF files must be sourced (they are Microsoft proprietary; if not available, use open alternatives: Questrial for Century Gothic, Carlito for Calibri). Font files will be in `public/fonts/` and referenced by absolute URL in production.

**Shared layout component** (`lib/pdf/layout.tsx`):

The common A4 layout from PRD 7.2, used by all document PDFs:
- Logo top-left (from settings.logo_url)
- Document title + number top-right (Century Gothic bold)
- Header line 1: company name, postal address, physical address
- Header line 2: phone, email, website, KRA PIN
- Party block (left): configurable label ("Bill to", "Prepared for", etc.)
- Details box (right): configurable key-value pairs
- Line items table with numbered rows
- Tax status line under the table
- Totals column on the right
- Two signature blocks (Terebra with signature + stamp images, other party blank)
- Footer: website URL

**Signature blocks** (`lib/pdf/signatures.tsx`):

Two-column layout. Left: other party (name, signature line, date). Right: Terebra (Elijah Njoroge Kang'ara, Managing Director, signature image from `settings.signature_url`, stamp image from `settings.stamp_url`).

**Style updates** (`lib/pdf/styles.ts`):

```tsx
// Update font families
page: { ..., fontFamily: 'Calibri' }
title: { ..., fontFamily: 'CenturyGothic' }
company: { ..., fontFamily: 'CenturyGothic' }
th: { ..., fontFamily: 'CenturyGothic' }
```

**Success criteria:**
- [ ] All PDFs use Century Gothic headings and Calibri body (or open equivalents)
- [ ] Logo renders from settings.logo_url
- [ ] Signature and stamp images render on Terebra's signature block
- [ ] A4 layout matches the Excel template structure
- [ ] Existing invoice and PO PDFs render with the new brand layout without data changes

---

#### Phase 1C: Quotation Module

**Files to create:**

| File | Purpose |
|------|---------|
| `lib/data/quotation.ts` | Data loader: `loadQuotation(id)` |
| `lib/pdf/quotation.tsx` | PDF renderer using shared layout |
| `app/api/quotations/[id]/pdf/route.ts` | PDF route handler |
| `app/(app)/quotations/page.tsx` | Quotation list page |
| `app/(app)/quotations/[id]/page.tsx` | Quotation detail page |
| `app/(app)/quotations/new/page.tsx` | New quotation form |
| `app/(app)/quotations/[id]/edit/page.tsx` | Edit quotation |
| `app/(app)/@modal/(.)quotations/new/page.tsx` | Modal intercepting route |
| `lib/actions/quotation.ts` | Server actions |

**Data loader** (`lib/data/quotation.ts`):

```tsx
export type QuotationDoc = {
  quote: Quotation & { customer: Customer; prepared_by_profile: Profile }
  lines: QuoteLine[]
  settings: Settings
}
export async function loadQuotation(id: string): Promise<QuotationDoc> { ... }
```

**PDF renderer** (`lib/pdf/quotation.tsx`):

Uses the shared layout from Phase 1B:
- Party block: "Prepared for" with customer name, phone, email
- Details box: Quote no., date, valid until, prepared by
- Line columns: #, description, unit, qty, unit price, amount
- Totals: subtotal, discount, delivery, total
- Terms footer: "Prices in KES, valid until [date]; payment due within 7 days of invoice; custom mixes prepared once the order is confirmed; Formulated by Dr. Jack Githae, supply subject to stock and lead times."
- Signature labels: "Terebra" and "Customer acceptance"
- Footer: "Sign and return to confirm your order."

**Server actions** (`lib/actions/quotation.ts`):

1. `createQuotation(formData)` — creates quotation with lines, sets valid_until = quote_date + settings.quote_validity_days
2. `updateQuotation(formData)` — edits draft quotation
3. `sendQuotation(id)` — changes status from draft to sent
4. `acceptQuotation(id)` — marks as accepted, creates sales order + invoice via `create_sales_order()`, sets `quotation.so_id`
5. `cancelQuotation(id)` — marks as cancelled (only from draft or sent)
6. `expireQuotations()` — cron: marks sent quotations past valid_until as expired

**Convert-to-order flow:**

The "Accept & create order" button on a sent quotation:
1. Copies quote lines into the `create_sales_order()` JSON payload (matching the existing pattern in `lib/actions/sales-order.ts`)
2. The existing `create_sales_order()` DB function handles SO + invoice creation
3. Links back: sets `quotation.so_id` and `sales_orders.quote_id`

**Navigation update** (`lib/nav.ts`):

Add "Quotations" to the Sell group, between Customers and Sales orders:

```tsx
{ name: 'Quotations', href: '/quotations', icon: 'FileCheck', roles: STAFF, ready: true },
```

**Success criteria:**
- [ ] Admin/Lead can create, edit, send, and cancel quotations
- [ ] Quotation PDF matches the brand template with correct terms
- [ ] "Accept & create order" converts a quotation to a sales order + invoice in one action
- [ ] Quotation list page shows all quotations with status badges
- [ ] Quote number follows QT-YYYY-#### format

---

#### Phase 1D: Delivery Note Module

**Files to create:**

| File | Purpose |
|------|---------|
| `lib/data/delivery-note.ts` | Data loader |
| `lib/pdf/delivery-note.tsx` | PDF renderer |
| `app/api/delivery-notes/[id]/pdf/route.ts` | PDF route |
| `app/(app)/delivery-notes/page.tsx` | List page |
| `app/(app)/delivery-notes/[id]/page.tsx` | Detail page |
| `lib/actions/delivery-note.ts` | Server actions |

**Integration with existing delivery flow:**

The existing `deliver_so()` function marks a sales order as delivered and deducts all stock in one shot. This must be refactored to support part deliveries:

**New database function** `public.create_delivery_note(p jsonb)`:

```
Input: { so_id, delivery_address, delivered_by, notes,
         lines: [{ so_line_id, delivered }] }
```

1. Validate SO is open or part_delivered
2. For each line, validate `delivered <= ordered - previously_delivered`
3. Create `delivery_notes` record with auto-numbered DN
4. Create `dn_lines` records
5. For stock products, create stock movements (negative qty) and release reservations for delivered quantity
6. Check if all SO lines are fully delivered:
   - Yes: update SO status to `delivered`, set `delivered_at`
   - No: update SO status to `part_delivered`
7. Return DN id and number

**Enum migration required:**

```sql
ALTER TYPE public.so_status ADD VALUE 'part_delivered' BEFORE 'delivered';
```

Note: `ALTER TYPE ... ADD VALUE` cannot run inside a transaction in Postgres. This must be in its own migration file or at the top of the migration outside a BEGIN/COMMIT block.

**UI flow (two modes):**

1. **Deliver all** (happy path): On the SO detail page, click "Deliver". Pre-fills all lines with full quantities. One-tap confirmation creates the DN.
2. **Partial delivery**: On the SO detail page, click "Create delivery note". Form shows all SO lines with editable "Delivered" quantities (defaulting to outstanding). Submit creates a DN for the specified quantities.

**PDF renderer** (`lib/pdf/delivery-note.tsx`):

- Party block: "Deliver to" with delivery address
- Details box: Delivery no., date, invoice no., delivered by
- Line columns: #, description, unit, ordered, delivered, outstanding
- No totals section
- Condition/remarks box
- Signatures: "Dispatched by Terebra" and "Goods received in good order by"
- Footer: "Check goods before signing; report shortage or damage within 24 hours."

**Navigation update:** Add "Delivery notes" to the Sell group after Invoices.

**Success criteria:**
- [ ] Delivery note auto-creates when an order is delivered
- [ ] Part deliveries tracked correctly (outstanding column accurate)
- [ ] PDF matches brand template with correct terms
- [ ] Stock deduction works correctly for full and partial deliveries

---

#### Phase 1E: Receipt Module

**Files to create:**

| File | Purpose |
|------|---------|
| `lib/data/receipt.ts` | Data loader |
| `lib/pdf/receipt.tsx` | PDF renderer |
| `app/api/receipts/[id]/pdf/route.ts` | PDF route |
| `app/(app)/receipts/page.tsx` | List page |
| `app/(app)/receipts/[id]/page.tsx` | Detail page |
| `lib/actions/receipt.ts` | Server actions |

**Auto-generation on payment match:**

Modify the existing `apply_payment()` function (or add a trigger/wrapper) so that when a payment is allocated to one or more invoices, a receipt is automatically created:

1. After `apply_payment()` completes successfully
2. Create receipt record with payment details (method, transaction ref, payer)
3. Create receipt_lines for each invoice the payment was allocated to
4. Each line shows: invoice_no, invoice_total, this_payment (allocation amount), balance after payment

**Database function** `public.create_receipt(p_payment uuid)`:

```sql
-- Called after payment is matched
-- Finds all allocations for this payment
-- Creates receipt + lines
-- Returns receipt_id and receipt_no
```

**Integration point:** Add a call to `create_receipt()` at the end of `apply_payment()` and `match_payment()` when the payment is successfully allocated.

**PDF renderer** (`lib/pdf/receipt.tsx`):

- Party block: "Received from" with customer name, phone, email
- Details box: Receipt no., date received, customer a/c, method, transaction ref
- Line columns: #, invoice no., total, this payment, balance
- Totals: total received
- Text: "Received by [issuer name]"
- Signatures: "Terebra" and "Customer copy"
- Footer: "Confirms funds received into Terebra accounts."

**Navigation update:** Add "Receipts" to the Sell group after Payments.

**Success criteria:**
- [ ] Receipt auto-generates when a payment is matched to invoices
- [ ] Receipt covers multiple invoices if payment is split across them
- [ ] Receipt PDF matches brand template
- [ ] Receipt number follows RCT-YYYY-#### format
- [ ] Receipt appears on the payment detail page

---

#### Phase 1F: Interlinked Records — Linked Panel, Create-From, Global Search

**Files to create:**

| File | Purpose |
|------|---------|
| `components/linked-panel.tsx` | Reusable linked records sidebar/panel |
| `components/global-search.tsx` | Global search component |
| `lib/actions/search.ts` | Server action for global search |
| `app/api/search/route.ts` | Search API route (for client-side) |

**Linked panel component** (`components/linked-panel.tsx`):

A reusable component that shows related records for any entity:

```tsx
type LinkedRecord = {
  type: 'quotation' | 'sales_order' | 'invoice' | 'delivery_note' | 'receipt' |
        'purchase_order' | 'grn' | 'supplier_invoice' | 'payment' | 'credit_note'
  id: string
  number: string
  status: string
  date: string
  total?: number
}

type LinkedPanelProps = {
  records: LinkedRecord[]
  createOptions?: { label: string; href: string }[]
}
```

The panel renders as a compact card on each record's detail page, showing:
- Each linked record as a row: icon, number, status badge, date, amount
- Clicking a row navigates to that record
- "Create from" buttons at the bottom (e.g., on quotation: "Create order", on SO: "Create delivery note")

**Data fetching per entity type:**

Each detail page loads its linked records. Example for an invoice:

```tsx
// On invoice detail page
const linked = await loadLinkedRecords('invoice', invoiceId)
// Returns: related SO, quotation (via SO), delivery notes (via SO), 
//          receipts (via payment allocations), credit notes, payments
```

The chain traversal follows foreign keys:
- `quotation.so_id` → `sales_orders.id`
- `sales_orders.quote_id` → `quotations.id`
- `invoices.so_id` → `sales_orders.id`
- `delivery_notes.so_id` → `sales_orders.id`
- `delivery_notes.invoice_id` → `invoices.id`
- `receipts.payment_id` → `payments.id`
- `payment_allocations.invoice_id` → `invoices.id`
- `credit_notes.invoice_id` → `invoices.id`

**Create-from buttons per entity:**

| From | Create |
|------|--------|
| Quotation (accepted) | Sales order (via accept flow) |
| Sales order (open) | Delivery note |
| Sales order (delivered) | — |
| Invoice (unpaid) | — |
| Payment (matched) | Receipt (auto) |

**Global search** (`components/global-search.tsx`):

A search input in the app layout header that searches across:
- Document numbers (QT, SO, TB/INV, DN, RCT, PO, GRN, SI, CN) — case-insensitive, partial match
- Customer name and phone
- Supplier name
- M-Pesa transaction codes (mpesa_trans_id)
- Payment references

Implementation: a single server action that runs parallel Supabase queries across tables, deduplicates, and returns a unified result set. Results link to the record's detail page.

**Where to place the search:** In the app layout sidebar header or as a command-palette (Cmd+K) dialog.

**Pages to update with linked panel:**

| Page | Add linked panel |
|------|-----------------|
| `app/(app)/quotations/[id]/page.tsx` | SO, invoice |
| `app/(app)/sales-orders/[id]/page.tsx` | Quotation, invoice, delivery notes |
| `app/(app)/invoices/[id]/page.tsx` | SO, quotation, delivery notes, receipts, credit notes, payments |
| `app/(app)/delivery-notes/[id]/page.tsx` | SO, invoice |
| `app/(app)/payments/[id]/page.tsx` | Invoices, receipt |
| `app/(app)/purchase-orders/[id]/page.tsx` | GRN, supplier invoices |
| `app/(app)/grn/[id]/page.tsx` | PO, supplier invoices |
| `app/(app)/supplier-invoices/[id]/page.tsx` | PO, GRN, supplier payments |
| `app/(app)/customers/[id]/page.tsx` | Quotations, SOs, invoices, payments |

**Success criteria:**
- [ ] Every record detail page shows a linked panel with related documents
- [ ] Clicking a linked record navigates to its detail page
- [ ] Create-from buttons work for the documented flows
- [ ] Global search finds records by document number, customer name, phone, and M-Pesa code
- [ ] Search results link to the correct detail page

---

#### Phase 1G: Settings Expansion and Home Screens per Role

**Settings form update:**

Expand `app/(app)/settings/settings-form.tsx` to include:
- **Company details section**: physical_address, website, company_reg, tax_status_line
- **Banking section**: bank_name, bank_branch, account_name, account_number, swift_code, mpesa_account_no
- **Documents section**: quote_validity_days, brand_color
- **Brand assets section**: logo upload, signature upload, stamp upload (using Supabase Storage)

**File upload for logo/signature/stamp:**

Upload to a Supabase Storage bucket (public for logo, private for signature/stamp). Store the public URL in settings. Use the existing Supabase client pattern.

**Home screens per role:**

The existing dashboard (`app/(app)/dashboard/page.tsx`) already shows a good admin/lead view. Modify it to be role-aware:

**Admin dashboard** (keep current + add):
- Quotations pending (sent, not yet accepted/expired)
- Delivery notes dispatched (not yet delivered)

**Lead dashboard** (similar to admin but focused on operations):
- My quotations to follow up
- Orders ready to deliver
- Payments to match (keep)

**Viewer dashboard** (read-only):
- Same KPIs but no action buttons, no "New sale" or "Process payment"

**Supplier dashboard** (already exists at `app/(supplier)/supplier/page.tsx`):
- Keep current: their POs, status updates

**Implementation approach:** Add conditional sections in the existing dashboard page based on `profile.role`, rather than creating separate page files. The existing `requireRole()` already provides the profile.

**Supplier statement PDF** (R9, Stage 1 scope):

| File | Purpose |
|------|---------|
| `lib/data/supplier-statement.ts` | Data loader |
| `lib/pdf/supplier-statement.tsx` | PDF renderer |
| `app/api/suppliers/[id]/statement/route.ts` | PDF route |

Follows the same pattern as the existing customer statement (`lib/pdf/statement.tsx`), showing POs, supplier invoices, payments, and balance for a date range.

**Success criteria:**
- [ ] Settings form shows all PRD 7.1 fields
- [ ] Logo, signature, and stamp uploads work via Supabase Storage
- [ ] Dashboard shows role-appropriate content
- [ ] Viewer sees no write actions
- [ ] Supplier statement PDF generates correctly

---

## SpecFlow Analysis — Gaps and Decisions

The SpecFlow analysis identified 40 issues across all flows. The critical items and their resolutions:

### Critical Decisions (must resolve before coding)

| # | Question | Default Decision | Rationale |
|---|----------|-----------------|-----------|
| 1 | **Invoice prefix: keep TB or change to INV?** | Keep TB | Existing printed invoices and M-Pesa payment references use TB. Changing breaks payment matching for customers who have memorized TB-2026-XXXX. Same for CUS vs CUST. |
| 2 | **How does the customer accept a quotation?** | Staff marks acceptance on the customer's behalf | Signed-link acceptance is a later enhancement (Stage 4 portal). For now, the Lead calls the customer, confirms, then clicks "Accept" in the app. |
| 3 | **Does part delivery replace or supplement "mark delivered"?** | Both: "Deliver all" for simple cases, "Create delivery note" for partial | Full delivery creates a DN with all lines delivered and calls `deliver_so()`. Partial delivery creates a DN with subset quantities and keeps SO open with status `part_delivered`. |
| 4 | **Is the receipt a formal numbered document?** | Yes: new `receipts` table with RCT-YYYY-#### numbering | The PRD explicitly requires a numbered receipt document. The existing email/SMS receipt is a notification, not a document. |
| 5 | **Font substitutes if Century Gothic/Calibri not available?** | Use Questrial (Century Gothic equivalent) + Carlito (Calibri equivalent) | Both are open-source, visually close to the originals, and available as TTF. If Brian provides the licensed fonts, swap them in later. |
| 6 | **What does the QR code encode?** | Signed verification URL using the existing `signedUrl` pattern | Recipient scans QR, sees the document online at `/i/qt.<id>.<sig>`. Extend `lib/links.ts` to support `qt`, `dn`, `rct` kinds. |
| 7 | **Are formulation requests a document type in Stage 1?** | No: treat custom mix records as the upstream link in the chain for now | Formulation requests (R12) are Stage 2 scope. In Stage 1, the chain starts at quotation. |

### Gaps to Address in Implementation

**Quotation flow:**
- Add `so_status` enum value `part_delivered` (migration: `ALTER TYPE so_status ADD VALUE 'part_delivered'`)
- Delivery fee handling: add `delivery_fee` to quotation and pass as a line item when converting to SO (the existing `create_sales_order` treats delivery as a line, not a field)
- "Formulated by Dr. Jack Githae" appears only on quotations containing custom mix lines
- "Custom mixes prepared once confirmed" term suppressed if quotation has only standard products
- Draft quotations are editable; sent quotations are not (edits require cancelling and re-creating)
- Expired quotations cannot be reopened; the Lead creates a new one

**Delivery note flow:**
- `deliver_so()` must be refactored to support partial delivery:
  - New wrapper `create_delivery_note(p jsonb)` that creates DN + deducts stock for delivered quantities only
  - If all SO lines fully delivered across all DNs, mark SO as `delivered`
  - If partially delivered, mark SO as `part_delivered`
  - Stock reservations partially released per delivery
- Customer `location` field serves as default delivery address; free-text override on the DN
- `delivered_by` is free-text (rider name or "Pick-up"), not a user reference

**Receipt flow:**
- Receipt auto-generates inside `apply_payment()` transaction (or immediately after)
- One receipt per payment (a payment split across invoices = one receipt with multiple lines)
- Manual payments also generate receipts
- Credit note applications do NOT generate receipts (they are adjustments, not payments)
- If SMS/email fails, the receipt still exists; delivery failure is not creation failure

**PDF templates:**
- SVG logos: convert to PNG for `@react-pdf/renderer` (it does not render arbitrary SVG files as images)
- Bank details appear on invoices and quotations only (payment instruction documents)
- `brand_color` replaces the hardcoded `GREEN = '#94D769'` in `lib/pdf/styles.ts` only; web theme stays as-is
- The `address` field in settings becomes `postal_address`; `physical_address` is new

**Interlinked records:**
- Formulation request link in the chain is stubbed (shows "Coming in Stage 2") 
- Global search uses debounced typeahead in the header, max 10 results, with "see all" link
- Performance: use `pg_trgm` GIN index on document numbers and customer name/phone for fast ILIKE search

**Home screens:**
- Supplier portal keeps current view; "status updates" means PO status changes visible in the PO list (already works)
- Viewer dashboard: same as current but no action buttons (already implemented via `canWrite`)
- Lead dashboard: add "Pending deliveries" widget (open SOs with invoices issued but not yet delivered)

**Numbering:**
- Keep TB and CUS prefixes. Add QT, DN, RCT doc kinds. No existing numbers change.
- If Brian later decides to change prefixes, that becomes a separate migration with customer notification.

## Alternative Approaches Considered

1. **Separate dashboard pages per role** vs **conditional sections in one page**: Chose conditional sections because the data fetching is largely shared and the existing page already has the patterns. Separate pages would duplicate ~80% of the code.

2. **Change TB prefix to INV** vs **keep TB**: Chose keeping TB for backward compatibility. Existing printed invoices carry TB numbers. The numbering system works; changing it would require re-numbering existing records and updating printed documents.

3. **Custom PDF engine (Puppeteer/Chrome)** vs **keep @react-pdf/renderer**: Chose keeping @react-pdf/renderer. It works well for the existing PDFs, runs in serverless (Vercel), and the shared layout component approach makes adding new document types straightforward.

4. **QR verification code**: The PRD mentions QR codes on documents. Deferred to a later enhancement because it requires a public verification URL endpoint and QR code generation library. The layout will reserve space for it.

## System-Wide Impact

### Interaction Graph

- `acceptQuotation()` → `create_sales_order()` DB function → creates SO + invoice + invoice lines + stock reservations + customer credit application
- `createDeliveryNote()` → `deliver_so()` DB function → stock movements + stock reservation release + SO status update
- `apply_payment()` → `create_receipt()` → receipt + receipt_lines creation
- `match_payment()` → `apply_payment()` → `create_receipt()`
- `expireQuotations()` cron → updates quotation statuses

### Error & Failure Propagation

- Quotation acceptance wraps `create_sales_order()` in a transaction; if SO creation fails, the quotation stays "sent"
- Delivery note creation wraps stock deduction; partial failure could leave a DN without stock adjustment. Mitigation: single DB function that creates DN and adjusts stock atomically
- Receipt creation after payment: if receipt creation fails, the payment is still matched (payment is the primary record). Receipt can be re-generated manually

### State Lifecycle Risks

- **Quotation expiry**: A sent quotation that is not accepted and not expired could linger. The `expireQuotations()` cron (called from `app/api/cron/daily/route.ts`) handles this, same as the existing `mark_overdue()` for invoices
- **Partial delivery orphans**: If a delivery note is created but the stock deduction fails, the DN would show delivered quantities that are not deducted from stock. Mitigation: atomic DB function
- **Receipt without payment**: Cannot happen because receipt references payment_id (NOT NULL FK)

### API Surface Parity

New API routes follow the existing pattern:
- `GET /api/quotations/[id]/pdf` — same as `/api/invoices/[id]/pdf`
- `GET /api/delivery-notes/[id]/pdf` — same pattern
- `GET /api/receipts/[id]/pdf` — same pattern
- `GET /api/suppliers/[id]/statement` — same as `/api/customers/[id]/statement`

### Integration Test Scenarios

1. **Full chain**: Create quotation → accept (creates SO + invoice) → deliver (creates DN) → pay (creates receipt) → verify all records linked in both directions
2. **Part delivery**: Create order with 3 lines → deliver 2 lines → verify outstanding on DN → deliver remaining → verify SO marked delivered
3. **Split payment across invoices**: One payment allocated to 2 invoices → receipt shows both lines with correct amounts
4. **Quotation expiry**: Create quotation → advance clock past valid_until → run cron → verify status is expired
5. **Global search**: Search by invoice number, customer phone, M-Pesa code → verify results return correct records

## Acceptance Criteria

### Functional Requirements

- [ ] All 5 document PDFs (quotation, invoice, PO, delivery note, receipt) match the Terebra brand template (PRD 7.2)
- [ ] Quotation CRUD with draft/sent/accepted/expired/cancelled lifecycle
- [ ] One-tap "Accept & create order" from quotation to sales order + invoice
- [ ] Delivery notes auto-create on order delivery with ordered/delivered/outstanding tracking
- [ ] Part deliveries supported across multiple delivery notes per SO
- [ ] Receipts auto-generate on payment matching, covering multiple invoices
- [ ] Every record detail page shows linked panel with related documents
- [ ] Create-from buttons navigate between chain steps
- [ ] Global search finds records by document number, name, phone, M-Pesa code
- [ ] Settings page includes all PRD 7.1 fields plus brand asset uploads
- [ ] Dashboard content adapts to user role (admin/lead/viewer/supplier)
- [ ] Supplier statement PDF available
- [ ] QT-YYYY-####, DN-YYYY-####, RCT-YYYY-#### numbering works correctly

### Non-Functional Requirements

- [ ] PDF generation completes in under 3 seconds
- [ ] Font files load correctly in Vercel serverless environment
- [ ] New tables have RLS policies matching existing security model
- [ ] Migration is additive (no destructive changes to existing data)

### Quality Gates

- [ ] All new server actions have error handling matching existing patterns
- [ ] TypeScript types defined for all new entities
- [ ] Navigation correctly filtered by role

## Dependencies & Prerequisites

- **Font files**: Century Gothic and Calibri TTF files needed. Fallback: use open-source Questrial and Carlito
- **Logo files**: Terebra Botanicals logo (SVG, PNG) needed from Brian. Currently uses a green "T" fallback
- **Signature and stamp images**: Elijah Kang'ara's signature and company stamp images needed from Brian
- **Supabase Storage bucket**: Create a "brand-assets" bucket for logo/signature/stamp uploads

## Risk Analysis & Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| Font files not available (proprietary) | PDFs use wrong fonts | Use Questrial + Carlito (open-source equivalents) |
| Logo/signature images not provided | Documents lack brand identity | Keep existing "T" fallback; flag to Brian |
| Migration conflicts with Brian's work | Schema divergence | Dennis works independently; merge on shared Supabase | 
| `create_sales_order()` changes break quotation acceptance | Order creation fails | Quotation acceptance calls the existing function with the same JSON shape; no changes to it |
| Partial delivery stock deduction race | Incorrect inventory | Atomic DB function with row-level locks |

## Documentation Plan

- Update CLAUDE.md / AGENTS.md if new conventions emerge
- No external docs needed; this is internal platform development

## Sources & References

### Origin

- **Origin document:** [docs/brainstorms/2026-12-20-prd-v1.2-implementation-requirements.md](docs/brainstorms/2026-12-20-prd-v1.2-implementation-requirements.md) — Key decisions carried forward: (1) Follow PRD stages 1-7 sequentially, (2) Keep KCB Paybill 522522 as payment method, (3) Build health features behind switches

### Internal References

- Existing invoice PDF: `lib/pdf/invoice.tsx`
- Existing PO PDF: `lib/pdf/po.tsx`
- Shared PDF styles: `lib/pdf/styles.ts`
- Data loader pattern: `lib/data/invoice.ts`
- Server action pattern: `lib/actions/sales-order.ts` (inferred from `create_sales_order()` usage)
- Settings table: `supabase/migrations/20261216000001_core.sql:57`
- Numbering system: `supabase/migrations/20261216000002_functions.sql:63-85`
- Role helpers: `supabase/migrations/20261216000002_functions.sql:4-37`
- Dashboard: `app/(app)/dashboard/page.tsx`
- Navigation: `lib/nav.ts`

### External References

- @react-pdf/renderer font registration: TTF and WOFF only, registered via `Font.register()`
- PRD v1.2 section 7 (document templates): `/private/tmp/claude-501/s/594873252018/scratchpad/prd-full.txt` lines 1133-1277

```mermaid
erDiagram
    customers ||--o{ quotations : has
    customers ||--o{ sales_orders : has
    customers ||--o{ invoices : has
    customers ||--o{ delivery_notes : has
    customers ||--o{ receipts : has
    
    quotations ||--o| sales_orders : "converts to"
    quotations ||--|{ quote_lines : contains
    
    sales_orders ||--o| invoices : generates
    sales_orders ||--o{ delivery_notes : fulfilled_by
    sales_orders ||--|{ so_lines : contains
    
    invoices ||--o{ payment_allocations : receives
    invoices ||--o{ credit_notes : adjusted_by
    invoices ||--|{ invoice_lines : contains
    
    delivery_notes ||--|{ dn_lines : contains
    dn_lines }o--|| so_lines : references
    
    payments ||--o{ payment_allocations : allocated_to
    payments ||--o| receipts : generates
    receipts ||--|{ receipt_lines : contains
    receipt_lines }o--|| invoices : references
    
    products ||--o{ quote_lines : listed_in
    custom_mixes ||--o{ quote_lines : listed_in
    
    settings ||--|| quotations : "validity from"
```
