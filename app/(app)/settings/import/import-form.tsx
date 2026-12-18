'use client'

import { useState } from 'react'
import { useFormAction } from '@/lib/use-form-action'
import { runImport, type ImportResult } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { selectClass } from '@/components/form-message'

export const TEMPLATES: Record<string, { label: string; columns: string; example: string }> = {
  customers: { label: 'Customers', columns: 'full_name, phone, email, location, type', example: 'Jane Wanjiru,07XXXXXXXX,jane@example.com,Nyeri,individual' },
  invoices: { label: 'Unpaid customer invoices', columns: 'customer, amount, invoice_date, due_date, reference', example: 'CUS-2026-0001,4500,2026-11-30,2026-12-07,Old inv 113' },
  stock: { label: 'Opening stock', columns: 'sku, qty', example: 'HT-TONIC-100,120' },
  supplier_balances: { label: 'What we owe suppliers', columns: 'supplier, amount, invoice_date, due_date, supplier_ref', example: 'Githae Herbal Products,38000,2026-11-15,2026-12-15,GH-552' },
}

export function ImportForm() {
  const [state, action, pending] = useFormAction<ImportResult>(runImport)
  const [kind, setKind] = useState('customers')
  const t = TEMPLATES[kind]
  const download = () => {
    const blob = new Blob([`${t.columns.replace(/\s/g, '')}\n${t.example}\n`], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${kind}-template.csv`; a.click()
  }
  return (
    <form onSubmit={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="kind">What are you importing?</Label>
          <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={selectClass}>
            {Object.entries(TEMPLATES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select></div>
        <div className="space-y-1.5"><Label htmlFor="file">CSV file</Label><Input id="file" name="file" type="file" accept=".csv,text/csv" required /></div>
      </div>
      <p className="text-sm text-muted-foreground">Columns: <code>{t.columns}</code>. <button type="button" onClick={download} className="underline">Download a template</button></p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="mode" value="check" variant="outline" disabled={pending}>{pending ? 'Working…' : 'Check file (saves nothing)'}</Button>
        <Button type="submit" name="mode" value="save" disabled={pending}>Import</Button>
      </div>
      {state && 'error' in state && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state && 'rows' in state && (
        <div role="status" className={`rounded-lg border p-4 text-sm ${state.errors.length ? 'border-destructive/40 bg-destructive/5' : 'border-primary bg-accent'}`}>
          <p className="font-medium">
            {state.errors.length ? `${state.errors.length} of ${state.rows} rows have problems. Nothing was saved. Fix them and try again.`
              : state.saved ? `Imported all ${state.ok} rows.` : `All ${state.ok} rows are valid. Press Import to save them.`}
          </p>
          {state.errors.length > 0 && <ul className="mt-2 list-disc pl-5">{state.errors.slice(0, 50).map((e) => <li key={e.row}>Row {e.row + 1}: {e.error}</li>)}</ul>}
        </div>
      )}
    </form>
  )
}
