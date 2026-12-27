# TereBra website v3 handover

Prepared 27 December 2026 for Brian. Base commit: `6079b05` on `main` of `Ob55/Terebra_Website-`.

**Pushing to `main` deploys to production.** Keep this on a branch until Dennis gives the go-ahead.

## Apply the changes

```bash
git checkout main && git pull
git checkout -b feature/five-doors-shule-wellness
git apply --index /path/to/terebra-website-changes.patch
git commit -m "Website v3: five doors, Shule, Wellness, shop sections"
npm install
npm run build
```

If `main` has moved on, use `git apply --3way --index` instead.

## Read first in the repo

- `docs/sign-off.md`: everything that must be confirmed before launch
- `docs/shule-wellness.md`: adding courses and events, and opening the assistant
- `docs/shop.md`: putting a tea on sale

## Before merging

1. Get Dennis's go-ahead.
2. Remove `testItem` from `shopItems` in `src/data/uzima.js` (the KES 1 payment test).
3. Update `src/data/wellness.js` with the activities Dennis wants to keep.
4. Get the edited privacy policy and terms approved again. Their punctuation and brand order changed, and bookings still need adding.
5. Leave `VITE_SHULE_CHAT` unset. The assistant stays closed until the five steps in `docs/shule-wellness.md` are done.
6. Replace the jar photos or the box pictures once the packaging is decided (`src/data/productPhotos.js`, `src/data/uzima.js`).

## After it goes live

- Send one real enquiry and one booking request, and check that both reach the ERP. They were tested only against a mocked ERP.
- Submit `sitemap.xml` in Google Search Console.
