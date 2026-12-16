'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'

export type ImportResult = { rows: number; ok: number; saved: boolean; errors: { row: number; error: string }[] } | { error: string } | null

// Small RFC 4180 CSV parser (quotes, escaped quotes, CRLF).
function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((x) => x.trim() !== '')) out.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim() !== '')) out.push(row)
  return out
}

export async function runImport(_: ImportResult, f: FormData): Promise<ImportResult> {
  const me = await assertRole('admin')
  if (typeof me === 'string') return { error: me }
  const kind = String(f.get('kind'))
  const file = f.get('file')
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a CSV file.' }
  if (file.size > 2 * 1024 * 1024) return { error: 'Keep each file under 2 MB.' }
  const rows = parseCsv((await file.text()).replace(/^\uFEFF/, ''))
  if (rows.length < 2) return { error: 'The file needs a header row and at least one data row.' }
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'))
  const records = rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])))
  const dryRun = f.get('mode') !== 'save'
  const { data, error } = await (await createClient()).rpc('import_opening', { p_kind: kind, p_rows: records, p_dry_run: dryRun })
  if (error) return { error: friendly(error) }
  if (data.saved) for (const p of ['/customers', '/invoices', '/inventory', '/supplier-invoices', '/dashboard']) revalidatePath(p)
  return data
}
