import type { Role } from '@/lib/types'

export type NavItem = { name: string; href: string; icon: string; roles: Role[]; ready: boolean; exact?: boolean }
export type NavGroup = { label?: string; items: NavItem[] }

const STAFF: Role[] = ['admin', 'lead', 'viewer', 'finance', 'care']
const WRITERS: Role[] = ['admin', 'lead']
const FINANCE: Role[] = ['admin', 'lead', 'finance']

export const NAV: NavGroup[] = [
  { items: [{ name: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard', roles: STAFF, ready: true }] },
  {
    label: 'Sell',
    items: [
      { name: 'Customers', href: '/customers', icon: 'Users', roles: STAFF, ready: true },
      { name: 'Quotations', href: '/quotations', icon: 'FileCheck', roles: STAFF, ready: true },
      { name: 'Sales orders', href: '/sales-orders', icon: 'ShoppingCart', roles: STAFF, ready: true },
      { name: 'Invoices', href: '/invoices', icon: 'FileText', roles: STAFF, ready: true },
      { name: 'Delivery notes', href: '/delivery-notes', icon: 'Truck', roles: STAFF, ready: true },
      { name: 'Payments', href: '/payments', icon: 'Wallet', roles: STAFF, ready: true },
      { name: 'Receipts', href: '/receipts', icon: 'ReceiptText', roles: STAFF, ready: true },
      { name: 'Credit notes', href: '/credit-notes', icon: 'Receipt', roles: STAFF, ready: true },
      { name: 'Follow-ups', href: '/follow-ups', icon: 'CalendarClock', roles: WRITERS, ready: true },
      { name: 'Sales targets', href: '/sales-targets', icon: 'Target', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Buy',
    items: [
      { name: 'Suppliers', href: '/suppliers', icon: 'Factory', roles: STAFF, ready: true },
      { name: 'Purchase orders', href: '/purchase-orders', icon: 'ClipboardList', roles: STAFF, ready: true },
      { name: 'Goods received', href: '/grn', icon: 'PackageCheck', roles: STAFF, ready: true },
      { name: 'Supplier invoices', href: '/supplier-invoices', icon: 'FileInput', roles: STAFF, ready: true },
      { name: 'Forecasts', href: '/forecasts', icon: 'TrendingUp', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { name: 'Products', href: '/products', icon: 'Package', roles: STAFF, ready: true },
      { name: 'Custom mixes', href: '/custom-mixes', icon: 'FlaskConical', roles: STAFF, ready: true },
      { name: 'Inventory', href: '/inventory', icon: 'Warehouse', roles: STAFF, ready: true },
      { name: 'Batches', href: '/batches', icon: 'Layers', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Finance',
    items: [
      { name: 'Expenses', href: '/expenses', icon: 'CreditCard', roles: FINANCE, ready: true },
      { name: 'Advances', href: '/advances', icon: 'HandCoins', roles: FINANCE, ready: true },
      { name: 'Budgets', href: '/budgets', icon: 'BarChart3', roles: FINANCE, ready: true },
      { name: 'Staff accounts', href: '/staff-accounts', icon: 'Wallet', roles: FINANCE, ready: true },
      { name: 'Payroll', href: '/payroll', icon: 'Banknote', roles: ['admin'], ready: true },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { name: 'Riders', href: '/riders', icon: 'Bike', roles: [...STAFF, 'rider'], ready: true },
      { name: 'Delivery zones', href: '/settings/delivery-zones', icon: 'MapPin', roles: WRITERS, ready: true },
      { name: 'Complaints', href: '/complaints', icon: 'MessageSquareWarning', roles: STAFF, ready: true },
      { name: 'Ratings', href: '/reviews', icon: 'Star', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Health',
    items: [
      { name: 'Patients', href: '/patient-conditions', icon: 'HeartPulse', roles: [...WRITERS, 'care'], ready: true },
      { name: 'Health profiles', href: '/health', icon: 'HeartPulse', roles: STAFF, ready: true },
      { name: 'Appointments', href: '/appointments', icon: 'CalendarCheck', roles: STAFF, ready: true },
      { name: 'Formulation requests', href: '/formulation-requests', icon: 'FlaskRound', roles: STAFF, ready: true },
      { name: 'Lessons', href: '/lessons', icon: 'GraduationCap', roles: STAFF, ready: true },
      { name: 'Challenges', href: '/challenges', icon: 'Trophy', roles: STAFF, ready: true },
      { name: 'Food lists', href: '/health/food-lists', icon: 'Leaf', roles: [...STAFF, 'care'], ready: true },
      { name: 'Lab bookings', href: '/lab-bookings', icon: 'Microscope', roles: [...WRITERS, 'care'], ready: true },
      { name: 'Coaching', href: '/coaching', icon: 'MessageSquareWarning', roles: [...WRITERS, 'care'], ready: true },
      { name: 'AI companion', href: '/health/companion', icon: 'Zap', roles: [...WRITERS, 'care'], ready: true },
    ],
  },
  {
    label: 'Growth',
    items: [
      { name: 'Agents', href: '/agents', icon: 'UserCheck', roles: STAFF, ready: true },
      { name: 'Referrals', href: '/referrals', icon: 'Share2', roles: STAFF, ready: true },
      { name: 'Subscriptions', href: '/subscriptions', icon: 'RefreshCcw', roles: STAFF, ready: true },
      { name: 'Gift vouchers', href: '/vouchers', icon: 'Gift', roles: FINANCE, ready: true },
      { name: 'Memberships', href: '/memberships', icon: 'Crown', roles: [...WRITERS, 'care'], ready: true },
      { name: 'Offers', href: '/offers', icon: 'Tag', roles: STAFF, ready: true },
      { name: 'Campaigns', href: '/campaigns', icon: 'Megaphone', roles: WRITERS, ready: true },
    ],
  },
  {
    label: 'Knowledge',
    items: [
      { name: 'Formulas', href: '/formulas', icon: 'FlaskConical', roles: ['admin'], ready: true },
      { name: 'Royalties', href: '/formulas/royalties', icon: 'Receipt', roles: ['admin'], ready: true },
      { name: 'Sourcing', href: '/sourcing', icon: 'Leaf', roles: STAFF, ready: true },
      { name: 'Courses', href: '/courses', icon: 'BookOpen', roles: STAFF, ready: true },
      { name: 'Reviews', href: '/reviews', icon: 'Star', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Oversight',
    items: [
      { name: 'Reports', href: '/reports', icon: 'BarChart3', roles: STAFF, ready: true },
      { name: 'Management pack', href: '/reports/pack', icon: 'FileCheck', roles: FINANCE, ready: true },
      { name: 'Wellness reports', href: '/reports/wellness', icon: 'HeartPulse', roles: [...WRITERS, 'care'], ready: true },
      { name: 'Outcomes registry', href: '/health/outcomes', icon: 'Database', roles: ['admin'], ready: true },
      { name: 'Month close', href: '/month-close', icon: 'CalendarCheck', roles: ['admin'], ready: true },
    ],
  },
  {
    label: 'Admin',
    items: [
      { name: 'Users', href: '/users', icon: 'UserCog', roles: ['admin'], ready: true },
      { name: 'Settings', href: '/settings', icon: 'Settings', roles: ['admin'], ready: true },
      { name: 'Message templates', href: '/settings/messages', icon: 'MessageCircle', roles: ['admin'], ready: true },
      { name: 'Accounting periods', href: '/settings/periods', icon: 'Calendar', roles: ['admin'], ready: true },
      { name: 'Lab partners', href: '/settings/labs', icon: 'Microscope', roles: ['admin'], ready: true },
      { name: 'Automations', href: '/settings/automations', icon: 'Zap', roles: ['admin'], ready: true },
      { name: 'WhatsApp assistant', href: '/whatsapp', icon: 'MessageCircle', roles: ['admin', 'lead'], ready: true },
      { name: 'Notifications', href: '/notifications', icon: 'Bell', roles: ['admin'], ready: true },
      { name: 'Audit log', href: '/audit', icon: 'ScrollText', roles: WRITERS, ready: true },
    ],
  },
]

// The doctor works with patients only: no selling, buying, catalogue or delivery. lib/supabase/proxy.ts keeps them there.
const DOCTOR_NAV: NavGroup[] = [{ items: [
  { name: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard', roles: ['care'], ready: true },
  { name: 'Patients', href: '/patient-conditions', icon: 'HeartPulse', roles: ['care'], ready: true },
] }]

const portal = (name: string, href: string, icon: string, exact = false): NavItem => ({ name, href, icon, roles: ['customer'], ready: true, exact })
const PATIENT_NAV: NavGroup[] = [
  { items: [portal('Home', '/portal', 'LayoutDashboard', true), portal('My health', '/portal/health', 'HeartPulse'), portal('Diet plan', '/portal/diet', 'Apple'), portal('Shop', '/portal/shop', 'ShoppingCart')] },
  { label: 'Appointments', items: [portal('Book 1:1', '/portal/book', 'Calendar'), portal('Custom formula', '/portal/formula', 'FlaskConical')] },
  { label: 'Documents', items: [
    portal('Invoices', '/portal/invoices', 'FileText'), portal('Quotations', '/portal/quotations', 'FileCheck'),
    portal('Receipts', '/portal/receipts', 'ReceiptText'), portal('Deliveries', '/portal/deliveries', 'Truck'),
  ] },
  { label: 'Account', items: [portal('My account', '/portal/account', 'UserCog'), portal('Feedback', '/portal/contact', 'MessageCircle')] },
]

export function navFor(role: Role): NavGroup[] {
  if (role === 'care') return DOCTOR_NAV
  if (role === 'customer') return PATIENT_NAV
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0
  )
}
