'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

const refresh = (id?: string) => { if (id) revalidatePath(`/payroll/${id}`); revalidatePath('/payroll') }

export async function createPayrollRun(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const month = Number(f.get('period_month'))
  const year = Number(f.get('period_year'))
  if (month < 1 || month > 12 || year < 2020) return { error: 'Enter a valid month and year.' }
  const supabase = await createClient()
  const { data, error } = await supabase.from('payroll_runs').insert({ period_month: month, period_year: year }).select('id').single()
  if (error) return { error: friendly(error) }
  revalidatePath('/payroll')
  redirect(`/payroll/${data.id}`)
}

export async function addPayslip(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const payroll_id = String(f.get('payroll_id'))
  const staff_id = String(f.get('staff_id'))
  const basic_salary = Number(f.get('basic_salary') || 0)
  const house_allowance = Number(f.get('house_allowance') || 0)
  const transport_allowance = Number(f.get('transport_allowance') || 0)
  const other_allowances = Number(f.get('other_allowances') || 0)
  const nhif = Number(f.get('nhif') || 0)
  const nssf = Number(f.get('nssf') || 0)
  const paye = Number(f.get('paye') || 0)
  const housing_levy = Number(f.get('housing_levy') || 0)
  const other_deductions = Number(f.get('other_deductions') || 0)
  const advance_deduction = Number(f.get('advance_deduction') || 0)
  const gross_pay = basic_salary + house_allowance + transport_allowance + other_allowances
  const total_deductions = nhif + nssf + paye + housing_levy + other_deductions + advance_deduction
  const net_pay = gross_pay - total_deductions
  if (gross_pay <= 0) return { error: 'Gross pay must be above zero.' }
  const supabase = await createClient()
  const { error } = await supabase.from('payslips').insert({
    payroll_id, staff_id, gross_pay, basic_salary, house_allowance, transport_allowance,
    other_allowances, nhif, nssf, paye, housing_levy, other_deductions, advance_deduction, net_pay,
  })
  if (error) return { error: friendly(error) }
  const { data: allSlips } = await supabase.from('payslips').select('gross_pay, net_pay').eq('payroll_id', payroll_id)
  const tg = (allSlips ?? []).reduce((s, p) => s + Number(p.gross_pay), 0)
  const tn = (allSlips ?? []).reduce((s, p) => s + Number(p.net_pay), 0)
  await supabase.from('payroll_runs').update({
    total_gross: tg, total_deductions: tg - tn, total_net: tn,
  }).eq('id', payroll_id)
  refresh(payroll_id)
  return { ok: 'Payslip added.' }
}

export async function approvePayrollRun(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('payroll_id'))
  const supabase = await createClient()
  const { data: slips } = await supabase.from('payslips').select('gross_pay, net_pay').eq('payroll_id', id)
  const total_gross = (slips ?? []).reduce((s, p) => s + Number(p.gross_pay), 0)
  const total_net = (slips ?? []).reduce((s, p) => s + Number(p.net_pay), 0)
  const { error } = await supabase.from('payroll_runs').update({
    status: 'approved', approved_by: me.id, approved_at: new Date().toISOString(),
    total_gross, total_deductions: total_gross - total_net, total_net,
  }).eq('id', id).eq('status', 'draft')
  if (error) return { error: friendly(error) }
  refresh(id)
  return { ok: 'Payroll run approved.' }
}

export async function markPayrollPaid(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const id = String(f.get('payroll_id'))
  const supabase = await createClient()
  const { error: runErr } = await supabase.from('payroll_runs').update({ status: 'paid' }).eq('id', id).eq('status', 'approved')
  if (runErr) return { error: friendly(runErr) }
  await supabase.from('payslips').update({ status: 'paid' }).eq('payroll_id', id)
  refresh(id)
  return { ok: 'Payroll marked as paid.' }
}
