import { paymentsReady } from '@/lib/shop/http'

// What the website sells: public tea name -> ERP product. The website only ever sees the slug, and
// invoices and receipts print the label, never the internal product name.
const teas = [
  { slug: 'imara', sku: 'TRB-HT-001-060G-P01', label: 'Imara Move, 60 g' },
  { slug: 'mizani', sku: 'TRB-HT-002-060G-P01', label: 'Mizani Balance, 60 g' },
  { slug: 'moto', sku: 'TRB-HT-003-060G-P01', label: 'Moto Spark, 60 g' },
  { slug: 'shujaa', sku: 'TRB-HT-004-060G-P01', label: 'Shujaa Men\u2019s Tonic, 60 g' },
  { slug: 'amani', sku: 'TRB-HT-005-060G-P01', label: 'Amani Calm, 60 g' },
  { slug: 'pumzi', sku: 'TRB-HT-006-060G-P01', label: 'Pumzi Fresh, 60 g' },
  { slug: 'safi', sku: 'TRB-HT-007-060G-P01', label: 'Safi Renew, 60 g' },
  { slug: 'dawa-afya', sku: 'TRB-HT-008-050G-P01', label: 'Dawa Afya, 50 g' },
  { slug: 'femme-comfort', sku: 'TRB-HT-009-050G-P01', label: 'Femme Comfort, 50 g' },
  { slug: 'glow-flow', sku: 'TRB-HT-010-050G-P01', label: 'Glow & Flow, 50 g' },
  { slug: 'hot-compress', sku: 'TRB-HT-011-250G-P01', label: 'Hot Compress, 250 g' },
  { slug: 'rebuild', sku: 'TRB-HT-012-050G-P01', label: 'Rebuild, 50 g' },
  { slug: 'soothe-glow', sku: 'TRB-HT-013-050G-P01', label: 'Soothe & Glow, 50 g' },
]

// A KES 1 item for checking payments. Every visitor sees it, and it takes a real payment when M-Pesa is live.
// To hide it, untick "Cleared for sale" on the product.
const TEST = { slug: 'test', sku: 'TEST-KES-1', label: 'Payment test item' }
export const TEST_SKU = TEST.sku

export const itemsOnOffer = () => (paymentsReady() ? [...teas, TEST] : [TEST])

export const MAX_QTY = 10
