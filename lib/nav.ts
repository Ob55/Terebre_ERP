import type { Role } from '@/lib/types'

export type NavItem = { name: string; href: string; icon: string; roles: Role[]; ready: boolean }
export type NavGroup = { label?: string; items: NavItem[] }

const STAFF: Role[] = ['admin', 'lead', 'viewer']
const WRITERS: Role[] = ['admin', 'lead']

// `ready: true` items show in the sidebar as coming in a later milestone.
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
    label: 'Health',
    items: [
      { name: 'Formulation requests', href: '/formulation-requests', icon: 'FlaskRound', roles: STAFF, ready: true },
      { name: 'Appointments', href: '/appointments', icon: 'CalendarCheck', roles: STAFF, ready: true },
      { name: 'Health profiles', href: '/health', icon: 'HeartPulse', roles: STAFF, ready: true },
      { name: 'Lessons', href: '/lessons', icon: 'GraduationCap', roles: STAFF, ready: true },
      { name: 'Challenges', href: '/challenges', icon: 'Trophy', roles: STAFF, ready: true },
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
    label: 'Finance',
    items: [
      { name: 'Expenses', href: '/expenses', icon: 'CreditCard', roles: STAFF, ready: true },
      { name: 'Advances', href: '/advances', icon: 'HandCoins', roles: STAFF, ready: true },
      { name: 'Payroll', href: '/payroll', icon: 'Banknote', roles: ['admin'], ready: true },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { name: 'Riders', href: '/riders', icon: 'Bike', roles: STAFF, ready: true },
      { name: 'Complaints', href: '/complaints', icon: 'MessageSquareWarning', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Growth',
    items: [
      { name: 'Agents', href: '/agents', icon: 'UserCheck', roles: STAFF, ready: true },
      { name: 'Referrals', href: '/referrals', icon: 'Share2', roles: STAFF, ready: true },
      { name: 'Subscriptions', href: '/subscriptions', icon: 'RefreshCcw', roles: STAFF, ready: true },
      { name: 'Offers', href: '/offers', icon: 'Tag', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Assets',
    items: [
      { name: 'Formulas', href: '/formulas', icon: 'FlaskConical', roles: STAFF, ready: true },
      { name: 'Sourcing', href: '/sourcing', icon: 'Leaf', roles: STAFF, ready: true },
      { name: 'Courses', href: '/courses', icon: 'BookOpen', roles: STAFF, ready: true },
      { name: 'Reviews', href: '/reviews', icon: 'Star', roles: STAFF, ready: true },
    ],
  },
  {
    label: 'Knowledge',
    items: [
      { name: 'Formulas', href: '/formulas', icon: 'BookOpen', roles: ['admin'], ready: true },
      { name: 'Sourcing', href: '/sourcing', icon: 'Leaf', roles: STAFF, ready: true },
      { name: 'Courses', href: '/courses', icon: 'GraduationCap', roles: STAFF, ready: true },
      { name: 'Reviews', href: '/reviews', icon: 'Star', roles: STAFF, ready: true },
    ],
  },
  { label: 'Oversight', items: [{ name: 'Reports', href: '/reports', icon: 'BarChart3', roles: STAFF, ready: true }] },
  {
    label: 'Admin',
    items: [
      { name: 'Users', href: '/users', icon: 'UserCog', roles: ['admin'], ready: true },
      { name: 'Settings', href: '/settings', icon: 'Settings', roles: ['admin'], ready: true },
      { name: 'Lab partners', href: '/settings/labs', icon: 'Microscope', roles: ['admin'], ready: true },
      { name: 'Audit log', href: '/audit', icon: 'ScrollText', roles: WRITERS, ready: true },
    ],
  },
]

export function navFor(role: Role): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0
  )
}
