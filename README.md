# Terebra ERP

Order-to-cash and procure-to-pay system for **Terebra Agri Services Limited**: customers, sales orders and instant invoices, M-Pesa collections with automatic matching, purchasing from Githae (POs, goods received, supplier invoices and payments), stock, and reports.

Built with **Next.js 16** (App Router, server actions), **Supabase** (Postgres, Auth, Row Level Security), **Tailwind v4** and **@react-pdf/renderer**. Deploys to **Vercel**.

## Roles

| Role | Can do |
|------|--------|
| **Admin** | Everything: users, settings, price changes, voids, overrides, manual (back-dated) entries, unmatching payments, stock adjustments |
| **Lead** | Day-to-day work: customers, sales orders, invoices, payments, POs, goods received, supplier invoices |
| **Viewer** | Read only |
| **Supplier** (Githae) | Separate portal: their POs (accept, reject, in production, ready), raise invoices against POs, see payments |

Permissions are enforced in the database (RLS policies and `SECURITY DEFINER` functions), not only in the UI. `scripts/test-rls.mjs` signs in as each role and checks the rules.

## Modules

- **Sell**: products with price history, custom mixes, customers, sales order → invoice (due in 7 days), invoice PDF, send by SMS/email with a signed public link, credit notes, void, customer statements.
- **Collect**: M-Pesa paybill (C2B) payments post and match themselves (by invoice number, customer number or phone). STK Push "pay now" prompts, SMS receipts, an unmatched queue with match suggestions, manual payments, daily reminders (day 5, due date, day 10) and overdue flags.
- **Online shop**: `/api/shop/*` serves terebra.africa/shop. Guest orders become sales orders marked Online, paid by M-Pesa prompt; unpaid ones expire. Opened in Settings, and only for products cleared for sale with a KEBS permit number.
- **Buy**: suppliers, purchase orders (PDF), supplier portal, goods received notes (raise stock), supplier invoices (approve or dispute), supplier payments, payables ageing.
- **Stock and oversight**: stock ledger, reservations, adjustments, low-stock alerts, dashboard, receivables and payables ageing, CSV exports, opening-balance import, audit log of every change.

## Getting started

Requirements: Node 20+, Docker (for the local database), a Supabase project.

```bash
npm install
cp .env.example .env.local        # then fill in the values (see below)
npm run dev                       # http://localhost:3010
```

For a fast local experience use the production build: `npm run preview`. Dev mode compiles each page the first time it is opened.

### Environment

All variables are listed in `.env.example`. Never commit `.env.local`.

| Group | Variables |
|-------|-----------|
| App | `NEXT_PUBLIC_SITE_URL` |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` |
| Security | `CRON_SECRET` (Vercel Cron bearer), `LINK_SECRET` (signs public invoice links) |
| M-Pesa | `MPESA_ENV` (`sandbox` or `production`), `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_C2B_SHORTCODE`, `MPESA_STK_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_TOKEN`, `MPESA_PUBLIC_URL` |
| Online shop | `SHOP_ORIGINS` (websites allowed to call `/api/shop/*`; blank = terebra.africa) |
| SMS / email | `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` (Africa's Talking), `RESEND_API_KEY`, `EMAIL_FROM` |

Without SMS or email keys, messages are stored in the outbox with status `logged` (visible under Notifications), so everything works in development.

Generate random secrets with `openssl rand -hex 32`.

### Database

Migrations live in `supabase/migrations/`.

```bash
npx supabase start                 # local stack (ports 5633x)
npx supabase db reset              # apply migrations + seed (demo data)
```

Demo users after a local reset (password `Terebra123!`): `admin@terebra.local`, `lead@terebra.local`, `viewer@terebra.local`, `supplier@terebra.local`.

To push migrations to the hosted project, preview first:

```bash
npx supabase db push --db-url "<session pooler URL>" --dry-run
npx supabase db push --db-url "<session pooler URL>"
```

`supabase/seed.sql` is for local development only. It is never pushed.

### M-Pesa (Daraja)

1. Create an app on the Safaricom developer portal and put its consumer key and secret in `.env.local`.
2. Set `MPESA_PUBLIC_URL` to a public https address (the Vercel URL, or `npm run tunnel` locally).
3. As Admin, open **Settings → M-Pesa**, press **Register callback URLs**, then use **Simulate paybill payment** (sandbox).

#### Prompting a customer's phone (STK push) from localhost

Sandbox values: `MPESA_ENV=sandbox`, `MPESA_STK_SHORTCODE=174379`, the public sandbox passkey from the Daraja docs, `MPESA_C2B_SHORTCODE=600977`.

```bash
npm run tunnel   # opens https://<random>.trycloudflare.com -> localhost:3010 and writes MPESA_PUBLIC_URL to .env.local
npm run dev      # (re)start after the tunnel is up, so the app uses the new address
```

Then open an invoice (**Send M-Pesa prompt** for its balance) or a customer (**Ask for payment by M-Pesa**: any amount, paid against their oldest invoices first). The phone shows the prompt; after the PIN, Safaricom calls back through the tunnel, the payment is recorded and matched, and the page updates by itself. Without a tunnel, press **Check status** next to the prompt: it asks Safaricom directly and records the payment the same way (the receipt number fills in if the callback arrives later). The tunnel address changes every run.

Production: the live consumer key, secret and passkey are in **Supabase Vault**, readable only by the server; no login can see or change them. Set `MPESA_ENV=production`, both shortcodes and a `MPESA_CALLBACK_TOKEN` the sandbox has never seen on Vercel. A developer stores the keys with `node scripts/mpesa-live.mjs keys` and, after deploying, connects the Paybill once with `node scripts/mpesa-live.mjs connect`. Safaricom accepts that once per Paybill.

Callbacks arrive at `/api/pay/c2b/confirmation/<token>`, `/api/pay/c2b/validation/<token>` and `/api/pay/stk/callback/<token>`. The path token must equal `MPESA_CALLBACK_TOKEN`. Each M-Pesa transaction code can only be stored once, so retries and STK/C2B duplicates never double-post.

## Tests

Run against the **local** stack (they refuse to run against a hosted database). They use `.env.test.local`, which holds the same variable names with local values from `npx supabase status`.

```bash
npm run test:rls                  # roles, permissions and business rules
npm run dev:test                  # dev server on the local database, then:
npm run test:pages                # every page and PDF for every role
npm run test:collect              # M-Pesa callbacks, duplicates, STK, reminders cron
npm run test:shop                 # online shop: orders, stock, M-Pesa, expiry (fake Safaricom)
npm run test:buy                  # POs, supplier portal, GRN, supplier invoices and payments
npm run test:corrections          # void payment, cancel order, reverse GRN, void supplier invoice, credit notes (no server needed)
```

`supabase/clear-business-data.sql` empties every business table but keeps logins (dry run by default; `-v do_commit=1` to apply).

## Deploying (Vercel)

1. Live: https://erp-system.terebra.africa (Vercel project `erp-system`, deploys on every push to `main`). To set it up again, import the repository in Vercel and add every variable from `.env.example` (production values).
2. `vercel.json` pins functions to `fra1` (next to the Supabase database in eu-central-1) and schedules the daily job at 05:00 UTC (08:00 Nairobi).
3. In Supabase → Authentication → URL configuration, set the Site URL to the Vercel URL and add `<url>/auth/confirm` to the redirect URLs.
4. Register the M-Pesa callback URLs again from **Settings → M-Pesa**.

## Project layout

```
app/(auth)          login
app/(app)           staff screens (role-filtered sidebar)
app/(supplier)      supplier portal
app/api             PDFs, M-Pesa callbacks, cron
app/i/[token]       signed public invoice/statement links
lib/                Supabase clients, auth guards, M-Pesa, notifications, PDFs
supabase/           migrations, seed, auth email templates, config
scripts/            test suites
```
