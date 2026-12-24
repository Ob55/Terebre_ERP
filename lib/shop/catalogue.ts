// What the website sells: public tea name -> ERP product. The website only ever sees the slug, and
// invoices and receipts print the label, never the internal product name.
const teas = [
  { slug: 'imara', sku: 'TRB-HT-001-060G-P01', label: 'Imara Move, 60 g' },
  { slug: 'mizani', sku: 'TRB-HT-002-060G-P01', label: 'Mizani Balance, 60 g' },
  { slug: 'moto', sku: 'TRB-HT-003-060G-P01', label: 'Moto Spark, 60 g' },
  { slug: 'shujaa', sku: 'TRB-HT-004-060G-P01', label: 'Shujaa Men’s Tonic, 60 g' },
  { slug: 'amani', sku: 'TRB-HT-005-060G-P01', label: 'Amani Calm, 60 g' },
  { slug: 'pumzi', sku: 'TRB-HT-006-060G-P01', label: 'Pumzi Fresh, 60 g' },
  { slug: 'safi', sku: 'TRB-HT-007-060G-P01', label: 'Safi Renew, 60 g' },
]

// Local payment testing only: a KES 1 item. Never on Vercel, whatever the settings say.
export const TEAS = process.env.SHOP_TEST_ITEM === '1' && !process.env.VERCEL
  ? [...teas, { slug: 'test', sku: 'TEST-KES-1', label: 'Test item' }]
  : teas

export const MAX_QTY = 10
