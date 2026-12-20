import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { renderExpenseClaim, type ExpenseClaimDoc } from '@/lib/pdf/expense-claim'
import { pdfResponse } from '@/lib/pdf/response'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile()
  if (!profile || !['admin', 'lead'].includes(profile.role)) return new Response('Forbidden', { status: 403 })
  const { id } = await params
  const supabase = await createClient()

  const [expRes, settingsRes] = await Promise.all([
    supabase.from('expenses').select('*, profiles!expenses_staff_id_fkey(full_name, email), expense_categories(name), approver:profiles!expenses_approved_by_fkey(full_name)').eq('id', id).single(),
    supabase.from('settings').select('*').limit(1).single(),
  ])

  if (!expRes.data || !settingsRes.data) return new Response('Not found', { status: 404 })

  const e = expRes.data
  const doc: ExpenseClaimDoc = {
    expense: { expense_no: e.expense_no, expense_date: e.expense_date, amount: Number(e.amount), description: e.description, status: e.status },
    staff: (e.profiles as { full_name: string; email: string | null }) ?? { full_name: 'Unknown', email: null },
    category: e.expense_categories as { name: string } | null,
    approver: e.approver as { full_name: string } | null,
    settings: settingsRes.data as { company_name: string; [k: string]: string | null },
  }

  const download = new URL(req.url).searchParams.has('download')
  return pdfResponse(await renderExpenseClaim(doc), `${e.expense_no}.pdf`, download)
}
