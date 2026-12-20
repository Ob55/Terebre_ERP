'use client'

import { addPayslip, approvePayrollRun, markPayrollPaid } from '../actions'
import { useFormAction } from '@/lib/use-form-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage, selectClass } from '@/components/form-message'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Role } from '@/lib/types'

type Staff = { id: string; full_name: string }
type Run = { id: string; status: string }

export function PayrollActions({ run, staff, role }: { run: Run; staff: Staff[]; role: Role }) {
  const [addState, addAction, addPending] = useFormAction(addPayslip, { resetOnOk: true })
  const [approveState, approveAction, approvePending] = useFormAction(approvePayrollRun)
  const [paidState, paidAction, paidPending] = useFormAction(markPayrollPaid)

  if (role !== 'admin') return null

  return (
    <div className="space-y-6">
      {run.status === 'draft' && (
        <Card>
          <CardHeader><CardTitle>Add payslip</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={addAction} className="space-y-4">
              <input type="hidden" name="payroll_id" value={run.id} />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <Label htmlFor="staff_id">Staff member</Label>
                  <select id="staff_id" name="staff_id" className={selectClass} required>
                    <option value="">Select staff</option>
                    {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="basic_salary">Basic salary</Label>
                  <Input id="basic_salary" name="basic_salary" type="number" min="0" step="0.01" required placeholder="0.00" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="house_allowance">House allowance</Label>
                  <Input id="house_allowance" name="house_allowance" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="transport_allowance">Transport allowance</Label>
                  <Input id="transport_allowance" name="transport_allowance" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="other_allowances">Other allowances</Label>
                  <Input id="other_allowances" name="other_allowances" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nhif">NHIF</Label>
                  <Input id="nhif" name="nhif" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nssf">NSSF</Label>
                  <Input id="nssf" name="nssf" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="paye">PAYE</Label>
                  <Input id="paye" name="paye" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="housing_levy">Housing Levy</Label>
                  <Input id="housing_levy" name="housing_levy" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="other_deductions">Other deductions</Label>
                  <Input id="other_deductions" name="other_deductions" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="advance_deduction">Advance deduction</Label>
                  <Input id="advance_deduction" name="advance_deduction" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={addPending}>{addPending ? 'Adding…' : 'Add payslip'}</Button>
                <FormMessage state={addState} />
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Actions</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {run.status === 'draft' && (
            <form onSubmit={approveAction}>
              <input type="hidden" name="payroll_id" value={run.id} />
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={approvePending}>{approvePending ? 'Approving…' : 'Approve payroll run'}</Button>
                <FormMessage state={approveState} />
              </div>
            </form>
          )}
          {run.status === 'approved' && (
            <form onSubmit={paidAction}>
              <input type="hidden" name="payroll_id" value={run.id} />
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={paidPending}>{paidPending ? 'Processing…' : 'Mark as paid'}</Button>
                <FormMessage state={paidState} />
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
