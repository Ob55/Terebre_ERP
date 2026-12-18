export type Role = 'admin' | 'lead' | 'supplier' | 'viewer'

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  lead: 'Terebra Lead',
  supplier: 'Supplier',
  viewer: 'Viewer',
}

export type Profile = {
  id: string
  full_name: string
  email: string | null
  role: Role
  supplier_id: string | null
  active: boolean
}

export type ActionState = { ok?: string; error?: string; dup?: { id: string; label: string }; id?: string } | null
