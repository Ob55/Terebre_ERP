import type { Role } from '@/lib/types'

export type NavItem = { name: string; href: string; icon: string; roles: Role[]; ready: boolean }
export type NavGroup = { label?: string; items: NavItem[] }

const STAFF: Role[] = ['admin', 'lead', 'viewer']
const WRITERS: Role[] = ['admin', 'lead']

// `ready: false` items show in the sidebar as coming in a later milestone.
export const NAV: NavGroup[] = [
  { items: [{ name: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard', roles: STAFF, ready: true }] },
  {
    label: 'Sell',
    items: [
      { name: 'Customers', href: '/customers', icon: 'Users', roles: STAFF, ready: false },
      { name: 'Sales orders', href: '/sales-orders', icon: 'ShoppingCart', roles: STAFF, ready: false },
      { name: 'Invoices', href: '/invoices', icon: 'FileText', roles: STAFF, ready: false },
      { name: 'Payments', href: '/payments', icon: 'Wallet', roles: STAFF, ready: false },
      { name: 'Credit notes', href: '/credit-notes', icon: 'Receipt', roles: STAFF, ready: false },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { name: 'Products', href: '/products', icon: 'Package', roles: STAFF, ready: false },
      { name: 'Custom mixes', href: '/custom-mixes', icon: 'FlaskConical', roles: STAFF, ready: false },
      { name: 'Inventory', href: '/inventory', icon: 'Warehouse', roles: STAFF, ready: false },
    ],
  },
  {
    label: 'Buy',
    items: [
      { name: 'Suppliers', href: '/suppliers', icon: 'Factory', roles: STAFF, ready: false },
      { name: 'Purchase orders', href: '/purchase-orders', icon: 'ClipboardList', roles: STAFF, ready: false },
      { name: 'Goods received', href: '/grn', icon: 'PackageCheck', roles: STAFF, ready: false },
      { name: 'Supplier invoices', href: '/supplier-invoices', icon: 'FileInput', roles: STAFF, ready: false },
    ],
  },
  { label: 'Oversight', items: [{ name: 'Reports', href: '/reports', icon: 'BarChart3', roles: STAFF, ready: false }] },
  {
    label: 'Admin',
    items: [
      { name: 'Users', href: '/users', icon: 'UserCog', roles: ['admin'], ready: true },
      { name: 'Settings', href: '/settings', icon: 'Settings', roles: ['admin'], ready: true },
      { name: 'Audit log', href: '/audit', icon: 'ScrollText', roles: WRITERS, ready: true },
    ],
  },
]

export function navFor(role: Role): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0
  )
}
