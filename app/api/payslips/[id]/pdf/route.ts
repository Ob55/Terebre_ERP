import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { renderPayslip, type PayslipDoc } from '@/lib/pdf/payslip'
import { pdfResponse } from '@/lib/pdf/response'

const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export async function GET(req: Request, ctx: RouteContext<'/api/payslips/[id]/pdf'>) {
  const profile = await getProfile()
  if (!profile || !['admin', 'lead'].includes(profile.role)) return new Response('Forbidden', { status: 403 })
  const { id } = await ctx.params
  const supabase = await createClient()

  const [psRes, settingsRes] = await Promise.all([
    supabase.from('payslips').select('*, profiles!payslips_staff_id_fkey(full_name, email), payroll_runs(period_month, period_year)').eq('id', id).single(),
    supabase.from('settings').select('*').limit(1).single(),
  ])

  if (!psRes.data || !settingsRes.data) return new Response('Not found', { status: 404 })

  const p = psRes.data
  const run = p.payroll_runs as { period_month: number; period_year: number }

  const doc: PayslipDoc = {
    payslip: {
      payslip_no: p.payslip_no,
      gross_pay: Number(p.gross_pay), basic_salary: Number(p.basic_salary),
      house_allowance: Number(p.house_allowance), transport_allowance: Number(p.transport_allowance),
      other_allowances: Number(p.other_allowances), nhif: Number(p.nhif), nssf: Number(p.nssf),
      paye: Number(p.paye), housing_levy: Number(p.housing_levy),
      other_deductions: Number(p.other_deductions), advance_deduction: Number(p.advance_deduction),
      net_pay: Number(p.net_pay),
    },
    staff: (p.profiles as { full_name: string; email: string | null }) ?? { full_name: 'Unknown', email: null },
    period: `${MONTHS[run.period_month]} ${run.period_year}`,
    settings: settingsRes.data as { company_name: string; [k: string]: string | null },
  }

  const download = new URL(req.url).searchParams.has('download')
  return pdfResponse(await renderPayslip(doc), `${p.payslip_no}.pdf`, download)
}
