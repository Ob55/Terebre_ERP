import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { FormShell } from '@/components/form-shell'
import { ExpenseForm } from '../expense-form'

export default async function NewExpensePage() {
  await requireRole('admin', 'lead')
  const supabase = await createClient()
  const { data: categories } = await supabase.from('expense_categories').select('id, name').eq('active', true).order('name')
  return (
    <FormShell title="New expense" description="Log an expense for reimbursement.">
      <ExpenseForm categories={categories ?? []} />
    </FormShell>
  )
}
